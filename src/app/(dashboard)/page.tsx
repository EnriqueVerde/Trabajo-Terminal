"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Battery,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { AlertDrawer, type DrawerAlert } from "@/components/iot/AlertDrawer";
import { ClinicalDisclaimer } from "@/components/iot/ClinicalDisclaimer";
import { MobileNtfyCard } from "@/components/iot/MobileNtfyCard";
import {
  ALERT_STATUS_META,
  EVENT_TYPE_LABELS,
  SEVERITY_META,
  formatDateTimeEs,
} from "@/lib/iot/privacy";
import { useUIStore } from "@/stores/ui.store";

type OverviewAlert = DrawerAlert & {
  node?: { alias: string; patientAlias: string };
};

type OverviewNode = {
  id: string;
  deviceId: string;
  alias: string;
  patientAlias: string;
  batteryPct: number;
  wifiConnected: boolean;
  i2cCalibrated: boolean;
  heapUsagePct: number;
  lastLatencyMs: number;
  pendingNvsCount: number;
  status: string;
  lastSeenAt: string;
};

type OverviewResponse = {
  kpis: {
    activeAlertsCount: number;
    totalAlertsCount: number;
    nodesCount: number;
    onlineNodesCount: number;
    avgLatencyMs: number;
    maxHeapUsagePct: number;
    totalPendingNvs: number;
    privacyCompliantPct: number;
  };
  nodes: OverviewNode[];
  recentAlerts: OverviewAlert[];
  recentLogs: Array<{
    id: string;
    deviceId: string;
    category: string;
    level: string;
    message: string;
    createdAt: string;
  }>;
};

function formatElapsedMMSS(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function DashboardHome() {
  const queryClient = useQueryClient();
  const { activeRole } = useUIStore();
  const [drawerAlert, setDrawerAlert] = useState<DrawerAlert | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const { data, isLoading } = useQuery<OverviewResponse>({
    queryKey: ["overview"],
    queryFn: async () => {
      const res = await fetch("/api/overview");
      if (!res.ok) throw new Error("Error al cargar el resumen");
      return res.json();
    },
    refetchInterval: 6000,
  });

  // Reloj en vivo para cronómetro long lie (Médico y Cuidador)
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const sendAlertMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo enviar la trama.");
      return json;
    },
    onSuccess: (json, vars) => {
      const cancelled = Boolean(vars.cancelled_manually);
      const sentMobile = Array.isArray(json.mobile_notifications)
        ? json.mobile_notifications.filter((m: { ok: boolean }) => m.ok).length
        : 0;
      if (cancelled) {
        toast.success("Pre-alerta cancelada manualmente (CU-03 / RN-01).");
      } else if (sentMobile > 0) {
        toast.success(`Caída confirmada registrada y enviada a ${sentMobile} celular(es) por ntfy.`);
      } else {
        toast.success("Caída confirmada registrada sin señal cruda (RNF-04). Configura un canal ntfy para recibirla en tu celular.");
      }
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["active-alerts-bell"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Error al procesar el evento.");
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
  });

  const quickStatusMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes: string }) => {
      const res = await fetch(`/api/alerts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al actualizar estado.");
      return json;
    },
    onSuccess: () => {
      toast.success("Estado de la alerta actualizado.");
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["active-alerts-bell"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo actualizar."),
  });

  // Cuenta regresiva RN-01 de 30 s
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      sendAlertMutation.mutate({
        device_id: "ESP32-TT-001",
        user_id: "USR-AM-01",
        timestamp: new Date().toISOString(),
        event_type: "CAIDA_CONFIRMADA",
        severity: "CRITICA",
        channel: "HTTP_WIFI",
        pre_alert_s: 30,
        cancelled_manually: false,
        retry_count: 0,
      });
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  function handleCancelCountdown() {
    setCountdown(null);
    sendAlertMutation.mutate({
      device_id: "ESP32-TT-001",
      user_id: "USR-AM-01",
      timestamp: new Date().toISOString(),
      event_type: "CAIDA_CANCELADA",
      severity: "MEDIA",
      channel: "HTTP_WIFI",
      pre_alert_s: 30,
      cancelled_manually: true,
      retry_count: 0,
    });
  }

  function exportQuickCsv() {
    const rows = data?.recentAlerts ?? [];
    if (!rows.length) return;
    const header = ["hora_evento", "nodo", "usuario", "tipo", "severidad", "estado", "notas"];
    const lines = rows.map((r) =>
      [r.occurredAt, r.deviceId, r.userIdentifier, r.eventType, r.severity, r.status, r.notes ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte-tt-2027-a165-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const kpis = data?.kpis;
  const primaryNode = data?.nodes?.[0];
  const recentAlerts = data?.recentAlerts ?? [];
  const activeAlerts = recentAlerts.filter((a) => a.status === "ACTIVA");
  const firstActive = activeAlerts[0];
  const batteryPct = primaryNode?.batteryPct ?? 86;
  const batteryHours = ((batteryPct / 100) * 7.2).toFixed(1);
  const ringOffset = Math.round(264 - (264 * batteryPct) / 100);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      {/* Pre-alerta interactiva global (para roles distintos a Adulto Mayor) */}
      {countdown !== null && activeRole !== "adulto_mayor" && (
        <div
          className="card"
          style={{
            padding: "var(--space-4) var(--space-5)",
            borderColor: "var(--color-danger)",
            background: "var(--color-danger-bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-3)",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <span className="pulse-dot" />
            <div>
              <strong style={{ color: "var(--color-danger)" }}>
                PRE-ALERTA EN ESP32-TT-001 (RN-01): <span className="mono-num">{countdown}</span> s restantes
              </strong>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                Al llegar a 0 s se registrará la caída y se enviará push real por ntfy a los celulares configurados.
              </div>
            </div>
          </div>
          <div className="toolbar">
            <button className="btn btn-ghost" onClick={handleCancelCountdown}>
              Simular cancelación (CU-03)
            </button>
            <button className="btn btn-danger" onClick={() => setCountdown(0)}>
              Confirmar ahora
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 1. VISTA ADULTO MAYOR — Accesibilidad alta, cero tecnicismos */}
      {/* ============================================================ */}
      {activeRole === "adulto_mayor" && (
        <div style={{ maxWidth: 680, width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
          {countdown !== null && (
            <div
              className="card"
              style={{
                padding: "var(--space-6)",
                textAlign: "center",
                border: "2px solid var(--color-danger)",
                background: "var(--color-danger-bg)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-4)",
              }}
            >
              <div>
                <span className="badge badge-danger" style={{ fontSize: "var(--text-sm)", padding: "6px 14px" }}>
                  AVISO DE CAÍDA EN CURSO
                </span>
              </div>
              <h1 style={{ margin: 0, fontSize: "1.65rem", color: "var(--color-danger)" }}>
                Avisaremos a tu familia en <span className="mono-num">{countdown}</span> segundos
              </h1>
              <p style={{ margin: 0, fontSize: "1.05rem" }}>
                Si solo fue un movimiento brusco y te sientes bien, presiona el botón verde de abajo.
              </p>
              <button
                className="btn"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  padding: "18px 20px",
                  fontSize: "1.1rem",
                  background: "var(--color-success)",
                  color: "#fff",
                  borderRadius: "var(--radius-lg)",
                }}
                onClick={handleCancelCountdown}
              >
                ESTOY BIEN · CANCELAR AVISO
              </button>
            </div>
          )}

          <div className="card" style={{ padding: "var(--space-8)", textAlign: "center", display: "flex", flexDirection: "column", gap: "var(--space-4)", alignItems: "center" }}>
            <div style={{ position: "relative", width: 120, height: 120 }}>
              <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-bg-secondary)" strokeWidth="9" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke={firstActive ? "var(--color-warning)" : "var(--color-success)"}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray="264"
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                <span className="mono-num" style={{ fontSize: "1.5rem", fontWeight: 700 }}>{batteryPct}%</span>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>Batería</span>
              </div>
            </div>

            <span className={`badge ${firstActive ? "badge-warning" : "badge-success"}`} style={{ fontSize: "var(--text-xs)", padding: "5px 12px" }}>
              {firstActive ? "AVISO ENVIADO A TU FAMILIA" : "ACTIVO Y FUNCIONANDO"}
            </span>

            <h1 style={{ margin: 0, fontSize: "1.7rem" }}>
              {firstActive ? "Ya avisamos a tus contactos de apoyo" : "Tu dispositivo te está cuidando"}
            </h1>

            <p style={{ margin: 0, fontSize: "1.02rem", color: "var(--color-text-secondary)", maxWidth: 500 }}>
              Te quedan aproximadamente <strong>{batteryHours} horas de batería</strong>. Recuerda ponerlo a cargar antes de dormir.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--space-3)", width: "100%", textAlign: "left", marginTop: "var(--space-2)" }}>
              <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)" }}>
                <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--color-primary-500)", textTransform: "uppercase" }}>Colocación</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>Sujeto en tu cintura (L3-L5)</div>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", marginTop: 2 }}>No lo guardes suelto en el bolsillo.</div>
              </div>
              <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)" }}>
                <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--color-success)", textTransform: "uppercase" }}>Tu privacidad</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>Sin cámaras ni rastreo</div>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", marginTop: 2 }}>Solo avisa si detecta una caída real.</div>
              </div>
            </div>

            <button
              className="btn btn-ghost"
              style={{ marginTop: "var(--space-2)" }}
              disabled={countdown !== null}
              onClick={() => setCountdown(30)}
            >
              <Timer size={16} /> Practicar botón «Cancelar» (prueba de 30 s)
            </button>
          </div>

          <ClinicalDisclaimer compact />
        </div>
      )}

      {/* ============================================================ */}
      {/* 2. VISTA CUIDADOR — Semáforo rápido + Línea de tiempo        */}
      {/* ============================================================ */}
      {activeRole === "cuidador" && (
        <>
          <div
            className="card"
            style={{
              padding: "var(--space-6)",
              borderColor: firstActive ? "var(--color-danger)" : "var(--color-success)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--space-4)",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: firstActive ? "var(--color-danger-bg)" : "var(--color-success-bg)",
                  color: firstActive ? "var(--color-danger)" : "var(--color-success)",
                  flexShrink: 0,
                }}
              >
                {firstActive ? <AlertTriangle size={28} /> : <CheckCircle2 size={28} />}
              </div>
              <div>
                <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, letterSpacing: "0.05em", color: firstActive ? "var(--color-danger)" : "var(--color-success)", textTransform: "uppercase" }}>
                  {firstActive ? "EMERGENCIA ACTIVA" : "TODO EN ORDEN"}
                </div>
                <h1 style={{ margin: "2px 0 0", fontSize: "1.35rem" }}>
                  {firstActive
                    ? `Caída detectada en ${firstActive.userIdentifier} (${formatElapsedMMSS(firstActive.occurredAt, nowMs)} sin atender)`
                    : "Adulto mayor monitoreado sin incidentes"}
                </h1>
                <p style={{ margin: "4px 0 0", fontSize: "var(--text-sm)", color: "var(--color-text-secondary)" }}>
                  {firstActive
                    ? `Confirmada a las ${formatDateTimeEs(firstActive.occurredAt)} tras vencer la ventana de 30 s.`
                    : "El dispositivo en cintura está funcionando correctamente y avisará al instante si ocurre una caída."}
                </p>
              </div>
            </div>

            {firstActive && (
              <div className="toolbar">
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    quickStatusMutation.mutate({
                      id: firstActive.id,
                      status: "EN_ATENCION",
                      notes: "Cuidador en contacto con el adulto mayor.",
                    })
                  }
                >
                  Ya estoy en contacto
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() =>
                    quickStatusMutation.mutate({
                      id: firstActive.id,
                      status: "ATENDIDA",
                      notes: "Adulto mayor verificado por el cuidador.",
                    })
                  }
                >
                  <CheckCircle2 size={15} /> Confirmar atención
                </button>
              </div>
            )}
          </div>

          <div className="stat-grid">
            <div className="card stat-card">
              <div className="stat-label"><span>Batería del dispositivo</span><Battery size={16} /></div>
              <div className="stat-value mono-num">{batteryPct} %</div>
              <div className="stat-sub">Aprox. {batteryHours} h de uso restante</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label"><span>Conexión en casa</span>{primaryNode?.wifiConnected ? <Wifi size={16} color="var(--color-success)" /> : <WifiOff size={16} color="var(--color-warning)" />}</div>
              <div className="stat-value" style={{ fontSize: "1.35rem", color: primaryNode?.wifiConnected ? "var(--color-success)" : "var(--color-warning)" }}>
                {primaryNode?.wifiConnected ? "Wi-Fi activo" : "Sin Wi-Fi (NVS)"}
              </div>
              <div className="stat-sub">Último reporte: {formatDateTimeEs(primaryNode?.lastSeenAt)}</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label"><span>Sensor lumbar</span><CheckCircle2 size={16} color="var(--color-success)" /></div>
              <div className="stat-value" style={{ fontSize: "1.35rem" }}>
                {primaryNode?.i2cCalibrated ? "Bien colocado" : "Revisar sensor"}
              </div>
              <div className="stat-sub">Privacidad RNF-04 verificada</div>
            </div>
          </div>

          <div className="card" style={{ padding: "var(--space-5)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)", flexWrap: "wrap", gap: "var(--space-2)" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Línea de tiempo reciente</h2>
                <p style={{ margin: "2px 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                  Haz clic en cualquier evento para agregar una nota o marcarlo como atendido.
                </p>
              </div>
              <button className="btn btn-ghost" style={{ fontSize: "var(--text-xs)" }} onClick={() => setCountdown(30)} disabled={countdown !== null}>
                <Timer size={14} /> Simular caída (30 s)
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              {recentAlerts.map((a) => {
                const st = ALERT_STATUS_META[a.status] ?? { label: a.status, badgeClass: "badge-neutral" };
                return (
                  <div
                    key={a.id}
                    onClick={() => setDrawerAlert(a)}
                    style={{
                      padding: "var(--space-4)",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--color-border)",
                      background: "var(--color-bg-secondary)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "var(--space-3)",
                      flexWrap: "wrap",
                      cursor: "pointer",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className="mono-num" style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
                          {formatDateTimeEs(a.occurredAt)}
                        </span>
                        <strong style={{ fontSize: "var(--text-sm)" }}>{EVENT_TYPE_LABELS[a.eventType] ?? a.eventType}</strong>
                        <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                      </div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)", marginTop: 4 }}>
                        {a.notes || "Sin nota registrada todavía. Haz clic para agregar seguimiento."}
                      </div>
                    </div>
                    <span style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--color-primary-500)" }}>
                      Seguimiento →
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <ClinicalDisclaimer />
        </>
      )}

      {/* ============================================================ */}
      {/* 3. VISTA PERSONA RESPONSABLE — Red móvil ntfy + Bitácora CSV */}
      {/* ============================================================ */}
      {activeRole === "responsable" && (
        <>
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <h1 className="page-title">Gestión Familiar y Red de Apoyo</h1>
              <p className="page-subtitle">
                Configura los celulares que reciben alertas reales (ntfy), supervisa la salud del nodo (RF-01) y descarga la bitácora (RF-05).
              </p>
            </div>
            <div className="toolbar">
              <button className="btn btn-ghost" onClick={exportQuickCsv}>
                <Download size={15} /> Exportar CSV
              </button>
              <button className="btn btn-primary" onClick={() => setCountdown(30)} disabled={countdown !== null}>
                <Timer size={15} /> Probar pre-alerta (30 s)
              </button>
            </div>
          </div>

          <div className="stat-grid">
            <div className="card stat-card">
              <div className="stat-label"><span>Alertas activas</span><AlertTriangle size={15} color={kpis?.activeAlertsCount ? "var(--color-danger)" : "var(--color-success)"} /></div>
              <div className="stat-value mono-num" style={{ color: kpis?.activeAlertsCount ? "var(--color-danger)" : undefined }}>{kpis?.activeAlertsCount ?? 0}</div>
              <div className="stat-sub">{kpis?.totalAlertsCount ?? 0} eventos acumulados</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label"><span>Nodos en línea</span><Cpu size={15} /></div>
              <div className="stat-value mono-num">{kpis?.onlineNodesCount ?? 0} / {kpis?.nodesCount ?? 0}</div>
              <div className="stat-sub">Batería principal: {batteryPct} %</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label"><span>Ventana RN-01</span><Clock size={15} /></div>
              <div className="stat-value mono-num">30 s</div>
              <div className="stat-sub">Cancelación manual antes del envío</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label"><span>Privacidad RNF-04</span><ShieldCheck size={15} color="var(--color-success)" /></div>
              <div className="stat-value mono-num" style={{ color: "var(--color-success)" }}>{kpis?.privacyCompliantPct ?? 100} %</div>
              <div className="stat-sub">0 % señales crudas enviadas</div>
            </div>
          </div>

          {/* Tarjeta real de notificaciones al celular por ntfy */}
          <MobileNtfyCard />

          <div className="card" style={{ padding: "var(--space-5)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)" }}>
              <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Eventos recientes del hogar (RF-06)</h2>
              <Link href="/bitacora" style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--color-primary-500)" }}>
                Ir a bitácora completa →
              </Link>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha / Hora</th>
                    <th>Evento</th>
                    <th>Estado</th>
                    <th style={{ textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAlerts.map((a) => {
                    const st = ALERT_STATUS_META[a.status] ?? { label: a.status, badgeClass: "badge-neutral" };
                    return (
                      <tr key={a.id} style={{ cursor: "pointer" }} onClick={() => setDrawerAlert(a)}>
                        <td className="mono-num" style={{ fontSize: "var(--text-xs)", whiteSpace: "nowrap" }}>{formatDateTimeEs(a.occurredAt)}</td>
                        <td>{EVENT_TYPE_LABELS[a.eventType] ?? a.eventType}</td>
                        <td><span className={`badge ${st.badgeClass}`}>{st.label}</span></td>
                        <td style={{ textAlign: "right", fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--color-primary-500)" }}>Abrir drawer →</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ClinicalDisclaimer />
        </>
      )}

      {/* ============================================================ */}
      {/* 4. VISTA DOCTOR / PARAMÉDICO — Triage + Cronómetro Long Lie  */}
      {/* ============================================================ */}
      {activeRole === "medico" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "var(--space-4)" }}>
            <div
              className="card"
              style={{
                padding: "var(--space-5)",
                borderColor: firstActive ? "var(--color-danger)" : "var(--color-success)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "var(--space-3)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", color: firstActive ? "var(--color-danger)" : "var(--color-success)" }}>
                  Intervalo Long Lie (Sin atención)
                </span>
                <span className={`badge ${firstActive ? "badge-danger" : "badge-success"}`}>
                  {firstActive ? `PRIORIDAD · ${firstActive.severity}` : "SIN EMERGENCIAS"}
                </span>
              </div>

              <div className="mono-num" style={{ fontSize: "2.5rem", fontWeight: 700, color: firstActive ? "var(--color-danger)" : "var(--color-success)" }}>
                {firstActive ? formatElapsedMMSS(firstActive.occurredAt, nowMs) : "00:00"}
              </div>

              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                {firstActive
                  ? `ID anonimizado: ${firstActive.userIdentifier} · Impacto: ${formatDateTimeEs(firstActive.occurredAt)} · Recepción: ${formatDateTimeEs(firstActive.receivedAt)}.`
                  : "Todos los incidentes confirmados han sido atendidos o cerrados."}
              </div>

              <div className="toolbar">
                {firstActive && (
                  <button className="btn btn-danger" onClick={() => setDrawerAlert(firstActive)}>
                    Abrir triage en drawer <ArrowRight size={15} />
                  </button>
                )}
                <span className="badge badge-info mono-num">SVM Se 97.7% · Sp 98.2%</span>
              </div>
            </div>

            <div className="stat-grid">
              <div className="card stat-card">
                <div className="stat-label"><span>Emergencias activas</span><AlertTriangle size={15} color="var(--color-danger)" /></div>
                <div className="stat-value mono-num">{kpis?.activeAlertsCount ?? 0}</div>
                <div className="stat-sub">Ordenadas por severidad</div>
              </div>
              <div className="card stat-card">
                <div className="stat-label"><span>Total episodios</span><Activity size={15} /></div>
                <div className="stat-value mono-num">{kpis?.totalAlertsCount ?? 0}</div>
                <div className="stat-sub">Historial anonimizado USR-AM-01</div>
              </div>
              <div className="card stat-card">
                <div className="stat-label"><span>Privacidad RNF-04</span><ShieldCheck size={15} color="var(--color-success)" /></div>
                <div className="stat-value mono-num" style={{ color: "var(--color-success)" }}>{kpis?.privacyCompliantPct ?? 100} %</div>
                <div className="stat-sub">Sin expediente clínico ni señal cruda</div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: "var(--space-5)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)", flexWrap: "wrap", gap: "var(--space-2)" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Cola de Triage Operativo (RF-06)</h2>
                <p style={{ margin: "2px 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                  Compara hora real del impacto vs recepción para identificar entregas diferidas por corte Wi-Fi (Flash NVS).
                </p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Severidad</th>
                    <th>ID Usuario</th>
                    <th>Impacto / Recepción</th>
                    <th>Canal / NVS</th>
                    <th>Estado</th>
                    <th style={{ textAlign: "right" }}>Triage</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAlerts.map((a) => {
                    const st = ALERT_STATUS_META[a.status] ?? { label: a.status, badgeClass: "badge-neutral" };
                    const sev = SEVERITY_META[a.severity] ?? { label: a.severity, badgeClass: "badge-neutral" };
                    return (
                      <tr key={a.id} style={{ cursor: "pointer" }} onClick={() => setDrawerAlert(a)}>
                        <td><span className={`badge ${sev.badgeClass}`}>{sev.label}</span></td>
                        <td className="mono-num" style={{ fontWeight: 700 }}>{a.userIdentifier}</td>
                        <td className="mono-num" style={{ fontSize: "var(--text-xs)" }}>
                          <div>Imp: {formatDateTimeEs(a.occurredAt)}</div>
                          <div style={{ color: "var(--color-text-muted)" }}>Rec: {formatDateTimeEs(a.receivedAt)}</div>
                        </td>
                        <td style={{ fontSize: "var(--text-xs)" }}>
                          {a.channel}
                          {a.retryCount > 0 && <span className="badge badge-warning" style={{ marginLeft: 6 }}>NVS ×{a.retryCount}</span>}
                        </td>
                        <td><span className={`badge ${st.badgeClass}`}>{st.label}</span></td>
                        <td style={{ textAlign: "right", fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--color-cyan)" }}>
                          Triage →
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ClinicalDisclaimer />
        </>
      )}

      {/* ============================================================ */}
      {/* 5. VISTA INGENIERÍA TT (ESCOM) — Bento + Simulador + Drawer  */}
      {/* ============================================================ */}
      {activeRole === "ingenieria" && (
        <>
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span className="badge badge-guinda">TT 2027-A165 · Comando Biomédico</span>
                <span className="badge badge-success">RNF-04 · 0 % señal cruda</span>
              </div>
              <h1 className="page-title">Consola de Ingeniería — Edge IoT &amp; Pruebas PH-05 / PH-06</h1>
              <p className="page-subtitle">
                Telemetría del nodo ESP32-S3, banco de pruebas con envío real al celular (ntfy), inspector JSON y resultados SisFall.
              </p>
            </div>
            <div className="toolbar">
              <Link href="/resultados" className="btn btn-ghost">
                Resultados TT-I
              </Link>
              <Link href="/alertas" className="btn btn-primary">
                Panel completo RF-06 <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          {/* Bento superior híbrido: Tarjeta de estado + 4 KPIs de telemetría */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--space-4)" }}>
            <div className="card stat-card">
              <div className="stat-label"><span>Alertas activas</span><AlertTriangle size={15} color={kpis?.activeAlertsCount ? "var(--color-danger)" : "var(--color-success)"} /></div>
              <div className="stat-value mono-num" style={{ color: kpis?.activeAlertsCount ? "var(--color-danger)" : undefined }}>
                {isLoading ? "…" : kpis?.activeAlertsCount ?? 0}
              </div>
              <div className="stat-sub">{kpis?.totalAlertsCount ?? 0} tramas recibidas</div>
            </div>

            <div className="card stat-card">
              <div className="stat-label"><span>Latencia Edge (RNF-01)</span><Clock size={15} color="var(--color-cyan)" /></div>
              <div className="stat-value mono-num" style={{ color: "var(--color-cyan)" }}>{kpis?.avgLatencyMs ?? 17.6} ms</div>
              <div className="stat-sub">Demo · Meta mediana &lt; 250 ms (PH-01)</div>
            </div>

            <div className="card stat-card">
              <div className="stat-label"><span>SRAM Heap (RNF-02)</span><Activity size={15} color="var(--color-primary-500)" /></div>
              <div className="stat-value mono-num">{kpis?.maxHeapUsagePct ?? 24.8} %</div>
              <div className="stat-sub">Límite &lt; 60 % (SVM: 6,076 B = 1.2 %)</div>
            </div>

            <div className="card stat-card">
              <div className="stat-label"><span>SVM RBF · SisFall</span><ShieldCheck size={15} color="var(--color-success)" /></div>
              <div className="stat-value mono-num" style={{ color: "var(--color-success)" }}>97.7 / 98.2%</div>
              <div className="stat-sub">AUC 0.997 · −92.9 % falsas alarmas</div>
            </div>
          </div>

          {/* Banco de pruebas PH-05 / PH-06 / RNF-04 */}
          <div className="card" style={{ padding: "var(--space-5)", borderColor: "var(--color-primary-500)" }}>
            <div style={{ marginBottom: "var(--space-3)" }}>
              <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Banco de Pruebas en Vivo (Con envío real al celular vía ntfy)</h2>
              <p style={{ margin: "2px 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                Dispara tramas reales a <code>POST /api/alerts</code> para probar recepción web, notificación push móvil y rechazo de señal cruda.
              </p>
            </div>
            <div className="toolbar">
              <button
                className="btn btn-danger"
                disabled={sendAlertMutation.isPending}
                onClick={() =>
                  sendAlertMutation.mutate({
                    device_id: "ESP32-TT-001",
                    user_id: "USR-AM-01",
                    timestamp: new Date().toISOString(),
                    event_type: "CAIDA_CONFIRMADA",
                    severity: "CRITICA",
                    channel: "HTTP_WIFI",
                    pre_alert_s: 30,
                    cancelled_manually: false,
                    retry_count: 0,
                  })
                }
              >
                <Radio size={15} /> Enviar caída confirmada (PH-06 + Celular)
              </button>

              <button className="btn btn-primary" disabled={countdown !== null} onClick={() => setCountdown(30)}>
                <Timer size={15} /> Simular pre-alerta 30 s (RN-01)
              </button>

              <button
                className="btn btn-ghost"
                disabled={sendAlertMutation.isPending}
                onClick={() =>
                  sendAlertMutation.mutate({
                    device_id: "ESP32-TT-002",
                    user_id: "SE06-LAB",
                    timestamp: new Date(Date.now() - 20000).toISOString(),
                    event_type: "REINTENTO_NVS",
                    severity: "ALTA",
                    channel: "HTTP_WIFI",
                    pre_alert_s: 30,
                    cancelled_manually: false,
                    retry_count: 3,
                  })
                }
              >
                Simular reenvío NVS (PH-05)
              </button>

              <button
                className="btn btn-ghost"
                disabled={sendAlertMutation.isPending}
                onClick={() =>
                  sendAlertMutation.mutate({
                    device_id: "ESP32-TT-001",
                    user_id: "USR-AM-01",
                    event_type: "CAIDA_CONFIRMADA",
                    raw_signal: [0.12, -0.99, 3.41],
                    ax: 0.12,
                  })
                }
              >
                <ShieldAlert size={15} /> Probar rechazo señal cruda (RNF-04)
              </button>
            </div>
          </div>

          {/* Configuración rápida de ntfy para pruebas inmediatas al celular */}
          <MobileNtfyCard compact />

          {/* Tabla de alertas con Drawer JSON + Dual-Core FreeRTOS */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "var(--space-5)" }}>
            <div className="card" style={{ padding: "var(--space-5)" }}>
              <h2 style={{ margin: "0 0 var(--space-3)", fontSize: "var(--text-lg)" }}>
                Tramas recibidas (clic para abrir Drawer JSON)
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Hora</th>
                      <th>Nodo</th>
                      <th>Evento</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAlerts.map((a) => {
                      const st = ALERT_STATUS_META[a.status] ?? { label: a.status, badgeClass: "badge-neutral" };
                      return (
                        <tr key={a.id} style={{ cursor: "pointer" }} onClick={() => setDrawerAlert(a)}>
                          <td className="mono-num" style={{ fontSize: "var(--text-xs)", whiteSpace: "nowrap" }}>{formatDateTimeEs(a.occurredAt)}</td>
                          <td className="mono-num" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>{a.deviceId}</td>
                          <td style={{ fontSize: "var(--text-xs)" }}>{EVENT_TYPE_LABELS[a.eventType] ?? a.eventType}</td>
                          <td><span className={`badge ${st.badgeClass}`}>{st.label}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Arquitectura Dual-Core FreeRTOS (Sección 14.4)</h2>
              <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", fontSize: "var(--text-xs)" }}>
                <strong style={{ color: "var(--color-cyan)" }}>Core 0 · 200 Hz Determinista</strong>
                <div style={{ color: "var(--color-text-secondary)", marginTop: 4 }}>
                  MPU-6050 I2C 400 kHz (ráfaga 14 B) → 2 Filtros de Kalman con R adaptativa (RMSE 0.95°) → Cola FreeRTOS sin bloqueo.
                </div>
              </div>
              <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", fontSize: "var(--text-xs)" }}>
                <strong style={{ color: "var(--color-primary-500)" }}>Core 1 · KFSM + SVM + HMI + Red</strong>
                <div style={{ color: "var(--color-text-secondary)", marginTop: 4 }}>
                  Búfer circular 400 muestras (9.4 KB) → 7 características → SVM RBF (188 SV, 6,076 B) → Pre-alerta 30 s → Wi-Fi JSON / NVS.
                </div>
              </div>
              <div style={{ marginTop: "auto", fontSize: "var(--text-xs)", color: "var(--color-text-muted)", display: "flex", justifyContent: "space-between", paddingTop: "var(--space-2)", borderTop: "1px solid var(--color-border)" }}>
                <span>Falsas alarmas SisFall (2,707 ADL)</span>
                <strong className="mono-num" style={{ color: "var(--color-success)" }}>675 → 48 (−92.9 %)</strong>
              </div>
            </div>
          </div>

          <ClinicalDisclaimer />
        </>
      )}

      {/* Drawer derecho deslizable compartido */}
      <AlertDrawer alert={drawerAlert} role={activeRole} onClose={() => setDrawerAlert(null)} />
    </div>
  );
}
