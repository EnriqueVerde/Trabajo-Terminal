"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AlertDrawer, type DrawerAlert } from "@/components/iot/AlertDrawer";
import { ClinicalDisclaimer } from "@/components/iot/ClinicalDisclaimer";
import { useUIStore } from "@/stores/ui.store";
import {
  ALERT_STATUS_META,
  EVENT_TYPE_LABELS,
  SEVERITY_META,
  formatDateTimeEs,
} from "@/lib/iot/privacy";

type FallAlertItem = {
  id: string;
  deviceId: string;
  userIdentifier: string;
  eventType: string;
  severity: string;
  status: string;
  channel: string;
  preAlertSeconds: number;
  cancelledManually: boolean;
  retryCount: number;
  rawSignalIncluded: boolean;
  privacyVerified: boolean;
  payloadJson: string;
  notes: string | null;
  occurredAt: string;
  receivedAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  node?: {
    alias: string;
    patientAlias: string;
    batteryPct: number;
    wifiConnected: boolean;
  };
};

type AlertsResponse = {
  alerts: FallAlertItem[];
  summary: {
    totalCount: number;
    activeCount: number;
    inProgressCount: number;
    attendedCount: number;
    cancelledCount: number;
    privacyCompliantPct: number;
  };
};

export default function AlertasPage() {
  const queryClient = useQueryClient();
  const { activeRole } = useUIStore();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [selectedAlert, setSelectedAlert] = useState<DrawerAlert | null>(null);
  const [showSimulator, setShowSimulator] = useState(false);

  // Estado del simulador CU-02 / CU-03 / CU-04 / PH-05 / PH-06
  const [simDeviceId, setSimDeviceId] = useState("ESP32-TT-001");
  const [simUserId, setSimUserId] = useState("USR-AM-01");
  const [simSeverity, setSimSeverity] = useState("CRITICA");
  const [simChannel, setSimChannel] = useState("HTTP_WIFI");
  const [countdown, setCountdown] = useState<number | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery<AlertsResponse>({
    queryKey: ["alerts", statusFilter, severityFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (severityFilter !== "ALL") params.set("severity", severityFilter);
      const res = await fetch(`/api/alerts?${params.toString()}`);
      if (!res.ok) throw new Error("No se pudieron cargar las alertas.");
      return res.json();
    },
    refetchInterval: 5000,
  });

  const sendAlertMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al enviar la trama.");
      return json;
    },
    onSuccess: (json, variables) => {
      const cancelled = Boolean(variables.cancelled_manually);
      const sentMobile = Array.isArray(json.mobile_notifications)
        ? json.mobile_notifications.filter((m: { ok: boolean }) => m.ok).length
        : 0;
      toast.success(
        cancelled
          ? "Pre-alerta cancelada manualmente (CU-03 / RN-01) registrada en bitácora."
          : sentMobile > 0
            ? `Alerta recibida (RF-06) y enviada a ${sentMobile} celular(es) por ntfy.`
            : "Alerta recibida por el receptor web (RF-06) y validada sin señal cruda (RNF-04)."
      );
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["active-alerts-bell"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Error al procesar la trama.");
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
  });

  const updateAlertMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const res = await fetch(`/api/alerts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo actualizar la alerta.");
      return json;
    },
    onSuccess: (json) => {
      toast.success(`Alerta actualizada a ${ALERT_STATUS_META[json.alert.status]?.label ?? json.alert.status}.`);
      setSelectedAlert(null);
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["active-alerts-bell"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar la alerta.");
    },
  });

  // Cuenta regresiva interactiva RN-01 (30 s) para probar CU-02 -> CU-03 / CU-04
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      sendAlertMutation.mutate({
        device_id: simDeviceId,
        user_id: simUserId,
        timestamp: new Date().toISOString(),
        event_type: "CAIDA_CONFIRMADA",
        severity: simSeverity,
        channel: simChannel,
        pre_alert_s: 30,
        cancelled_manually: false,
        retry_count: 0,
      });
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  function handleCancelPreAlert() {
    setCountdown(null);
    sendAlertMutation.mutate({
      device_id: simDeviceId,
      user_id: simUserId,
      timestamp: new Date().toISOString(),
      event_type: "CAIDA_CANCELADA",
      severity: "MEDIA",
      channel: simChannel,
      pre_alert_s: 30,
      cancelled_manually: true,
      retry_count: 0,
    });
  }

  function handleTestRawSignalRejection() {
    sendAlertMutation.mutate({
      device_id: simDeviceId,
      user_id: simUserId,
      timestamp: new Date().toISOString(),
      event_type: "CAIDA_CONFIRMADA",
      severity: "ALTA",
      raw_signal: [0.12, -0.98, 3.42],
      ax: 0.12,
    });
  }

  const summary = data?.summary;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
            <span className="badge badge-guinda">RF-06 · CU-04 · PH-06</span>
            <span className="badge badge-success">Polling activo (5 s)</span>
          </div>
          <h1 className="page-title">Alertas de Emergencia</h1>
          <p className="page-subtitle">
            Receptor en tiempo real de tramas JSON enviadas por el nodo ESP32-S3 al familiar o personal médico.
          </p>
        </div>

        <div className="toolbar">
          <button className="btn btn-ghost" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={15} /> Actualizar
          </button>
          <button className="btn btn-primary" onClick={() => setShowSimulator((s) => !s)}>
            <Radio size={15} /> {showSimulator ? "Ocultar simulador ESP32" : "Simulador de pruebas (PH-05 / PH-06)"}
          </button>
        </div>
      </div>

      {/* KPIs de alertas */}
      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-label"><span>Activas</span><AlertTriangle size={15} color="var(--color-danger)" /></div>
          <div className="stat-value" style={{ color: summary?.activeCount ? "var(--color-danger)" : undefined }}>
            {summary?.activeCount ?? 0}
          </div>
          <div className="stat-sub">Requieren verificación inmediata</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>En atención</span><Timer size={15} color="var(--color-warning)" /></div>
          <div className="stat-value">{summary?.inProgressCount ?? 0}</div>
          <div className="stat-sub">Seguimiento en curso</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Atendidas</span><CheckCircle2 size={15} color="var(--color-success)" /></div>
          <div className="stat-value">{summary?.attendedCount ?? 0}</div>
          <div className="stat-sub">Incidentes cerrados</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Canceladas (CU-03)</span><XCircle size={15} /></div>
          <div className="stat-value">{summary?.cancelledCount ?? 0}</div>
          <div className="stat-sub">Abortadas antes de 30 s (RN-01)</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Cumplimiento RNF-04</span><ShieldCheck size={15} color="var(--color-success)" /></div>
          <div className="stat-value" style={{ color: "var(--color-success)" }}>
            {summary?.privacyCompliantPct ?? 100} %
          </div>
          <div className="stat-sub">0 tramas con señal cruda IMU</div>
        </div>
      </div>

      {/* Simulador interactivo de nodo ESP32 */}
      {showSimulator && (
        <div className="card" style={{ padding: "var(--space-5)", borderColor: "var(--color-guinda)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)", flexWrap: "wrap", gap: "var(--space-2)" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>
                Simulador del Nodo Edge ESP32-S3 (Pruebas CU-02, CU-03, CU-04, PH-05 y PH-06)
              </h2>
              <p style={{ margin: "2px 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                Envía tramas reales a <code>POST /api/alerts</code> para probar el receptor web sin necesidad de tener el hardware conectado.
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--space-3)", marginBottom: "var(--space-4)" }}>
            <div>
              <label className="input-label">ID del Nodo</label>
              <select className="select" style={{ width: "100%", marginTop: 4 }} value={simDeviceId} onChange={(e) => setSimDeviceId(e.target.value)}>
                <option value="ESP32-TT-001">ESP32-TT-001 (Lumbar Principal)</option>
                <option value="ESP32-TT-002">ESP32-TT-002 (Prototipo ESCOM)</option>
              </select>
            </div>
            <div>
              <label className="input-label">Identificador usuario (RNF-04)</label>
              <input
                className="input-plain"
                style={{ width: "100%", marginTop: 4 }}
                value={simUserId}
                onChange={(e) => setSimUserId(e.target.value)}
              />
            </div>
            <div>
              <label className="input-label">Severidad del impacto</label>
              <select className="select" style={{ width: "100%", marginTop: 4 }} value={simSeverity} onChange={(e) => setSimSeverity(e.target.value)}>
                <option value="CRITICA">Crítica</option>
                <option value="ALTA">Alta</option>
                <option value="MEDIA">Media</option>
              </select>
            </div>
            <div>
              <label className="input-label">Canal de notificación</label>
              <select className="select" style={{ width: "100%", marginTop: 4 }} value={simChannel} onChange={(e) => setSimChannel(e.target.value)}>
                <option value="HTTP_WIFI">Wi-Fi (HTTP JSON)</option>
                <option value="MQTT_WIFI">Wi-Fi (MQTT)</option>
                <option value="BLE_BACKUP">Bluetooth (BLE respaldo)</option>
              </select>
            </div>
          </div>

          {countdown !== null && (
            <div
              style={{
                padding: "var(--space-4)",
                borderRadius: "var(--radius-md)",
                background: "var(--color-danger-bg)",
                border: "1px solid var(--color-danger)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "var(--space-3)",
                marginBottom: "var(--space-4)",
              }}
            >
              <div>
                <strong style={{ color: "var(--color-danger)", fontSize: "var(--text-base)" }}>
                  Pre-alerta activa en pantalla HMI (CU-02 / RN-01): {countdown} s restantes
                </strong>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
                  Si el usuario no pulsa «Cancelar», la alerta se transmitirá automáticamente al llegar a 0 s (CU-04).
                </div>
              </div>
              <button className="btn btn-primary" onClick={handleCancelPreAlert}>
                Cancelar falsa alarma (CU-03)
              </button>
            </div>
          )}

          <div className="toolbar">
            <button
              className="btn btn-danger"
              disabled={sendAlertMutation.isPending || countdown !== null}
              onClick={() =>
                sendAlertMutation.mutate({
                  device_id: simDeviceId,
                  user_id: simUserId,
                  timestamp: new Date().toISOString(),
                  event_type: "CAIDA_CONFIRMADA",
                  severity: simSeverity,
                  channel: simChannel,
                  pre_alert_s: 30,
                  cancelled_manually: false,
                  retry_count: 0,
                })
              }
            >
              Enviar caída confirmada (CU-04 / PH-06)
            </button>

            <button
              className="btn btn-primary"
              disabled={countdown !== null}
              onClick={() => setCountdown(30)}
            >
              <Timer size={15} /> Simular pre-alerta 30 s (RN-01)
            </button>

            <button
              className="btn btn-ghost"
              disabled={sendAlertMutation.isPending}
              onClick={() =>
                sendAlertMutation.mutate({
                  device_id: simDeviceId,
                  user_id: simUserId,
                  timestamp: new Date(Date.now() - 25000).toISOString(),
                  event_type: "REINTENTO_NVS",
                  severity: simSeverity,
                  channel: simChannel,
                  pre_alert_s: 30,
                  cancelled_manually: false,
                  retry_count: 3,
                  notes: "Entrega diferida desde memoria Flash NVS tras recuperación de Wi-Fi (PH-05).",
                })
              }
            >
              Simular reenvío Flash NVS (PH-05)
            </button>

            <button
              className="btn btn-ghost"
              disabled={sendAlertMutation.isPending}
              onClick={handleTestRawSignalRejection}
              title="Prueba negativa RNF-04: el servidor debe rechazar la trama si contiene señales crudas de IMU"
            >
              <ShieldAlert size={15} /> Probar rechazo de señal cruda (RNF-04)
            </button>
          </div>
        </div>
      )}

      {/* Filtros + Tabla principal RF-06 */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "var(--space-3)",
            marginBottom: "var(--space-4)",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Tabla de Alertas Recibidas</h2>
          <div className="toolbar">
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">Todos los estados</option>
              <option value="ACTIVA">Activas</option>
              <option value="EN_ATENCION">En atención</option>
              <option value="ATENDIDA">Atendidas</option>
              <option value="CANCELADA">Canceladas (CU-03)</option>
              <option value="PENDIENTE_REENVIO">Pendiente NVS</option>
            </select>

            <select className="select" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
              <option value="ALL">Todas las severidades</option>
              <option value="CRITICA">Crítica</option>
              <option value="ALTA">Alta</option>
              <option value="MEDIA">Media</option>
              <option value="BAJA">Baja</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="skeleton" style={{ height: 180 }} />
        ) : !data?.alerts?.length ? (
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-sm)", textAlign: "center", padding: "var(--space-6)" }}>
            No hay alertas que coincidan con el filtro seleccionado.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Marca temporal</th>
                  <th>Nodo / Usuario</th>
                  <th>Tipo de evento</th>
                  <th>Severidad</th>
                  <th>Canal / NVS</th>
                  <th>Privacidad RNF-04</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {data.alerts.map((alert) => {
                  const st = ALERT_STATUS_META[alert.status] ?? { label: alert.status, badgeClass: "badge-neutral" };
                  const sev = SEVERITY_META[alert.severity] ?? { label: alert.severity, badgeClass: "badge-neutral" };
                  return (
                    <tr key={alert.id}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ fontWeight: 600, fontSize: "var(--text-xs)" }}>
                          {formatDateTimeEs(alert.occurredAt)}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>
                          Recibida: {formatDateTimeEs(alert.receivedAt)}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{alert.deviceId}</div>
                        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
                          {alert.userIdentifier}
                        </div>
                      </td>
                      <td>
                        <div>{EVENT_TYPE_LABELS[alert.eventType] ?? alert.eventType}</div>
                        {alert.notes && (
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {alert.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${sev.badgeClass}`}>{sev.label}</span>
                      </td>
                      <td style={{ fontSize: "var(--text-xs)" }}>
                        <div>{alert.channel}</div>
                        {alert.retryCount > 0 && (
                          <span className="badge badge-warning" style={{ marginTop: 2 }}>
                            {alert.retryCount} reintento(s) NVS
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-success" style={{ gap: 4 }}>
                          <ShieldCheck size={12} /> Sin señal cruda
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "nowrap" }}>
                          {alert.status === "ACTIVA" && (
                            <button
                              className="btn btn-primary"
                              style={{ padding: "4px 10px", fontSize: "var(--text-xs)" }}
                              onClick={() => updateAlertMutation.mutate({ id: alert.id, status: "EN_ATENCION" })}
                            >
                              Atender
                            </button>
                          )}
                          {(alert.status === "ACTIVA" || alert.status === "EN_ATENCION") && (
                            <button
                              className="btn btn-ghost"
                              style={{ padding: "4px 10px", fontSize: "var(--text-xs)" }}
                              onClick={() => setSelectedAlert(alert)}
                            >
                              Cerrar
                            </button>
                          )}
                          <button
                            className="btn btn-ghost"
                            style={{ padding: "4px 8px", fontSize: "var(--text-xs)" }}
                            title="Abrir panel lateral derecho (Drawer)"
                            onClick={() => setSelectedAlert(alert)}
                          >
                            <Code2 size={14} /> Drawer
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Panel lateral derecho deslizable (Drawer Opción 2) */}
      <AlertDrawer alert={selectedAlert} role={activeRole} onClose={() => setSelectedAlert(null)} />

      <ClinicalDisclaimer />
    </div>
  );
}
