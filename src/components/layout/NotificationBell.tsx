"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bell, CheckCircle2 } from "lucide-react";
import { EVENT_TYPE_LABELS, formatDateTimeEs } from "@/lib/iot/privacy";

type ActiveAlertNotification = {
  id: string;
  deviceId: string;
  userIdentifier: string;
  eventType: string;
  severity: string;
  occurredAt: string;
};

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { data } = useQuery<{ alerts: ActiveAlertNotification[] }>({
    queryKey: ["active-alerts-bell"],
    queryFn: async () => {
      const res = await fetch("/api/alerts?status=ACTIVA&limit=6");
      if (!res.ok) return { alerts: [] };
      return res.json();
    },
    refetchInterval: 8000,
  });

  const items = data?.alerts ?? [];

  return (
    <div style={{ position: "relative" }}>
      <button
        className="btn btn-ghost"
        style={{ padding: "var(--space-2)" }}
        onClick={() => setOpen((o) => !o)}
        aria-label="Alertas activas"
      >
        <Bell size={18} />
        {items.length > 0 && (
          <span
            className="badge badge-danger"
            style={{ position: "absolute", top: -4, right: -4, padding: "0 5px" }}
          >
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="dropdown-panel" style={{ right: 0, top: "calc(100% + 8px)", width: 320 }}>
          <div
            style={{
              padding: "var(--space-2) var(--space-3)",
              fontSize: "var(--text-xs)",
              fontWeight: 700,
              color: "var(--color-text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Alertas activas (RF-06)
          </div>
          <div className="dropdown-divider" />

          {items.length === 0 ? (
            <div
              style={{
                padding: "var(--space-3)",
                fontSize: "var(--text-sm)",
                color: "var(--color-text-muted)",
                display: "flex",
                alignItems: "center",
                gap: "var(--space-2)",
              }}
            >
              <CheckCircle2 size={15} color="var(--color-success)" />
              Sin alertas de caída pendientes.
            </div>
          ) : (
            items.map((alert) => (
              <button
                key={alert.id}
                className="dropdown-item"
                style={{ flexDirection: "column", alignItems: "flex-start", gap: 3 }}
                onClick={() => {
                  setOpen(false);
                  router.push("/alertas");
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, width: "100%" }}>
                  <AlertTriangle size={14} color="var(--color-danger)" />
                  <strong style={{ fontSize: "var(--text-sm)" }}>
                    {EVENT_TYPE_LABELS[alert.eventType] ?? alert.eventType}
                  </strong>
                </div>
                <span style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
                  {alert.deviceId} ({alert.userIdentifier}) · {formatDateTimeEs(alert.occurredAt)}
                </span>
              </button>
            ))
          )}

          <div className="dropdown-divider" />
          <button
            className="dropdown-item"
            style={{ justifyContent: "center", color: "var(--color-guinda)", fontWeight: 600 }}
            onClick={() => {
              setOpen(false);
              router.push("/alertas");
            }}
          >
            Ir al panel de alertas →
          </button>
        </div>
      )}
    </div>
  );
}
