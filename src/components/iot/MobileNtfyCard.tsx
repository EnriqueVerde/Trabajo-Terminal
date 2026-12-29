"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCircle2, Save, Send, Smartphone, Sparkles } from "lucide-react";
import { toast } from "sonner";

type TargetRow = {
  id: string;
  name: string;
  role: string;
  priorityOrder: number;
  channel: string;
  ntfyTopic: string;
  enabled: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  CUIDADOR: "Cuidador",
  RESPONSABLE: "Persona Responsable",
  MEDICO_PARAMEDICO: "Doctor / Paramédico",
};

export function MobileNtfyCard({ compact = false }: { compact?: boolean }) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, { ntfyTopic: string; enabled: boolean }>>({});

  const { data, isLoading } = useQuery<{ targets: TargetRow[]; serverUrl: string }>({
    queryKey: ["mobile-targets"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error("No se pudieron cargar los canales móviles.");
      return res.json();
    },
  });

  useEffect(() => {
    if (!data?.targets) return;
    const next: Record<string, { ntfyTopic: string; enabled: boolean }> = {};
    for (const t of data.targets) {
      next[t.id] = { ntfyTopic: t.ntfyTopic, enabled: t.enabled };
    }
    setDrafts(next);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (target: TargetRow) => {
      const draft = drafts[target.id] ?? { ntfyTopic: target.ntfyTopic, enabled: target.enabled };
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: target.id,
          name: target.name,
          role: target.role,
          priorityOrder: target.priorityOrder,
          ntfyTopic: draft.ntfyTopic,
          enabled: draft.enabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo guardar el canal.");
      return json;
    },
    onSuccess: (_json, target) => {
      toast.success(`Canal móvil guardado para ${target.name}.`);
      queryClient.invalidateQueries({ queryKey: ["mobile-targets"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Error al guardar.");
    },
  });

  const testMutation = useMutation({
    mutationFn: async (topic: string) => {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", ntfyTopic: topic }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo enviar la prueba al celular.");
      return json;
    },
    onSuccess: (json) => {
      toast.success(`¡Alerta enviada a tu celular! Revisa la app ntfy en el canal «${json.topic}».`);
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar la prueba.");
    },
  });

  function generateTopic(id: string) {
    const suffix = Math.random().toString(36).slice(2, 7);
    const topic = `tt2027-a165-${suffix}`;
    setDrafts((cur) => ({
      ...cur,
      [id]: { ...(cur[id] ?? { enabled: true }), ntfyTopic: topic },
    }));
  }

  return (
    <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-3)", flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Smartphone size={18} color="var(--color-primary-500)" />
            <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>
              Alertas Reales al Celular (Push ntfy · Gratis)
            </h2>
          </div>
          <p style={{ margin: "4px 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
            Cada caída confirmada en <code>POST /api/alerts</code> enviará automáticamente una notificación urgente a los celulares configurados (sin señal cruda, RNF-04).
          </p>
        </div>
        <span className="badge badge-success" style={{ gap: 4 }}>
          <BellRing size={12} /> Prioridad Urgente (5/5)
        </span>
      </div>

      {!compact && (
        <div
          style={{
            padding: "var(--space-3) var(--space-4)",
            borderRadius: "var(--radius-md)",
            background: "var(--color-bg-secondary)",
            border: "1px solid var(--color-border)",
            fontSize: "var(--text-xs)",
            color: "var(--color-text-secondary)",
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: "var(--color-text-primary)" }}>Cómo recibir la alerta en tu celular en 1 minuto:</strong>
          <div>1. Instala la app gratuita <strong>ntfy</strong> en tu celular (Google Play o App Store).</div>
          <div>2. Abre <strong>ntfy</strong>, toca el botón <strong>+</strong> y suscríbete a un nombre de canal único (por ejemplo el que generes aquí con el botón <em>Generar canal</em>).</div>
          <div>3. Escribe ese mismo nombre abajo, pulsa <strong>Guardar</strong> y luego <strong>Probar celular</strong>.</div>
        </div>
      )}

      {isLoading ? (
        <div className="skeleton" style={{ height: 120 }} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          {(data?.targets ?? []).map((target) => {
            const draft = drafts[target.id] ?? { ntfyTopic: target.ntfyTopic, enabled: target.enabled };
            const hasTopic = draft.ntfyTopic.trim().length > 0;
            return (
              <div
                key={target.id}
                style={{
                  padding: "var(--space-3) var(--space-4)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--color-border)",
                  background: "var(--color-bg-secondary)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-2)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  <div>
                    <strong style={{ fontSize: "var(--text-sm)" }}>
                      {target.priorityOrder}. {target.name}
                    </strong>{" "}
                    <span className="badge badge-neutral" style={{ marginLeft: 4 }}>
                      {ROLE_LABELS[target.role] ?? target.role}
                    </span>
                  </div>
                  <button
                    className={`badge ${draft.enabled ? "badge-success" : "badge-neutral"}`}
                    style={{ border: "none", cursor: "pointer", padding: "4px 10px" }}
                    onClick={() =>
                      setDrafts((cur) => ({
                        ...cur,
                        [target.id]: { ...draft, enabled: !draft.enabled },
                      }))
                    }
                  >
                    {draft.enabled ? "Activo" : "Pausado"}
                  </button>
                </div>

                <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    className="input-plain"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="Nombre del canal ntfy (ej. tt2027-a165-mi-cel)"
                    value={draft.ntfyTopic}
                    onChange={(e) =>
                      setDrafts((cur) => ({
                        ...cur,
                        [target.id]: { ...draft, ntfyTopic: e.target.value },
                      }))
                    }
                  />
                  <button
                    className="btn btn-ghost"
                    style={{ padding: "6px 10px", fontSize: "var(--text-xs)" }}
                    onClick={() => generateTopic(target.id)}
                    title="Generar un nombre de canal único"
                  >
                    <Sparkles size={13} /> Generar canal
                  </button>
                  <button
                    className="btn btn-ghost"
                    style={{ padding: "6px 10px", fontSize: "var(--text-xs)" }}
                    disabled={saveMutation.isPending}
                    onClick={() => saveMutation.mutate(target)}
                  >
                    <Save size={13} /> Guardar
                  </button>
                  <button
                    className="btn btn-primary"
                    style={{ padding: "6px 12px", fontSize: "var(--text-xs)" }}
                    disabled={!hasTopic || testMutation.isPending}
                    onClick={() => testMutation.mutate(draft.ntfyTopic)}
                  >
                    <Send size={13} /> Probar celular
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
        <CheckCircle2 size={14} color="var(--color-success)" />
        Servidor ntfy activo: <code className="mono-num">{data?.serverUrl ?? "https://ntfy.sh"}</code> · Sin registro ni costo.
      </div>
    </div>
  );
}
