"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { ALERT_STATUS_META, EVENT_TYPE_LABELS, formatDateTimeEs } from "@/lib/iot/privacy";
import type { RoleKey } from "@/lib/constants/roles";

export type DrawerAlert = {
  id: string;
  deviceId: string;
  userIdentifier: string;
  eventType: string;
  severity: string;
  status: string;
  channel: string;
  retryCount: number;
  payloadJson: string;
  notes: string | null;
  occurredAt: string;
  receivedAt: string;
};

export function AlertDrawer({
  alert,
  role,
  onClose,
}: {
  alert: DrawerAlert | null;
  role: RoleKey;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    setNoteDraft(alert?.notes ?? "");
  }, [alert]);

  const updateMutation = useMutation({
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
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["active-alerts-bell"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Error al actualizar la alerta.");
    },
  });

  if (!alert) return null;

  const st = ALERT_STATUS_META[alert.status] ?? { label: alert.status, badgeClass: "badge-neutral" };
  const showJson = role === "ingenieria" || role === "medico";
  const kicker =
    role === "medico"
      ? "Triage Clínico-Operativo · Drawer"
      : role === "ingenieria"
        ? "Inspector de Trama JSON · RNF-04"
        : "Seguimiento de Alerta · RF-06";

  const delaySec = Math.max(
    0,
    Math.round((Date.parse(alert.receivedAt) - Date.parse(alert.occurredAt)) / 1000)
  );

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-label="Detalle de alerta">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "var(--space-2)",
              paddingBottom: "var(--space-3)",
              borderBottom: "1px solid var(--color-border)",
            }}
          >
            <div>
              <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", color: "var(--color-primary-500)" }}>
                {kicker}
              </div>
              <h3 style={{ margin: "2px 0 0", fontSize: "var(--text-lg)" }}>
                {alert.deviceId} · {EVENT_TYPE_LABELS[alert.eventType] ?? alert.eventType}
              </h3>
              <div className="mono-num" style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", marginTop: 2 }}>
                Impacto: {formatDateTimeEs(alert.occurredAt)}
              </div>
            </div>
            <button className="btn btn-ghost" style={{ padding: 6 }} onClick={onClose}>
              <X size={16} />
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-3)" }}>
            <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)" }}>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>Estado</div>
              <div style={{ marginTop: 6 }}>
                <span className={`badge ${st.badgeClass}`}>{st.label}</span>
              </div>
            </div>
            <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)" }}>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>Privacidad RNF-04</div>
              <div style={{ marginTop: 6, fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--color-success)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <ShieldCheck size={14} /> Sin señal cruda
              </div>
            </div>
          </div>

          <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", border: "1px solid var(--color-border)", fontSize: "var(--text-xs)", display: "flex", flexDirection: "column", gap: 4 }}>
            <div><strong>Usuario ID:</strong> <span className="mono-num">{alert.userIdentifier}</span></div>
            <div><strong>Recepción en servidor:</strong> <span className="mono-num">{formatDateTimeEs(alert.receivedAt)}</span> ({delaySec} s de tránsito)</div>
            <div>
              <strong>Canal:</strong> {alert.channel}
              {alert.retryCount > 0 ? ` · ${alert.retryCount} reintento(s) desde Flash NVS (PH-05)` : " · Entrega directa"}
            </div>
          </div>

          {showJson && (
            <div>
              <div className="input-label" style={{ marginBottom: 6 }}>
                Trama JSON verificada del nodo Edge (RNF-04 / PH-06)
              </div>
              <pre className="code-block">{alert.payloadJson}</pre>
            </div>
          )}

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label">
              {role === "medico" ? "Nota de triage / atención médica" : "Nota del familiar o cuidador"}
            </label>
            <textarea
              className="textarea"
              placeholder="Ej. Contacto telefónico establecido; persona consciente y sin lesiones."
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "var(--space-2)",
            flexWrap: "wrap",
            paddingTop: "var(--space-4)",
            borderTop: "1px solid var(--color-border)",
            marginTop: "var(--space-4)",
          }}
        >
          <button className="btn btn-ghost" onClick={onClose}>
            Cerrar
          </button>
          <button
            className="btn btn-ghost"
            disabled={updateMutation.isPending}
            onClick={() => updateMutation.mutate({ id: alert.id, status: "EN_ATENCION", notes: noteDraft })}
          >
            {role === "medico" ? "En ruta / Atención" : "En atención"}
          </button>
          <button
            className="btn btn-primary"
            disabled={updateMutation.isPending}
            onClick={() =>
              updateMutation.mutate({
                id: alert.id,
                status: "ATENDIDA",
                notes: noteDraft || "Incidente verificado y atendido desde el panel.",
              })
            }
          >
            <CheckCircle2 size={15} /> Marcar atendida
          </button>
        </div>
      </aside>
    </>
  );
}
