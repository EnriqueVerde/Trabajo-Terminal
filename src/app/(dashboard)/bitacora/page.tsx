"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw, ScrollText, ShieldCheck } from "lucide-react";
import { LOG_CATEGORY_LABELS, formatDateTimeEs } from "@/lib/iot/privacy";

type LogEntry = {
  id: string;
  deviceId: string;
  category: string;
  level: string;
  message: string;
  metadataJson: string | null;
  createdAt: string;
};

const LEVEL_BADGE: Record<string, string> = {
  CRITICAL: "badge-danger",
  WARNING: "badge-warning",
  SUCCESS: "badge-success",
  INFO: "badge-info",
};

export default function BitacoraPage() {
  const [category, setCategory] = useState("ALL");
  const [level, setLevel] = useState("ALL");

  const { data, isLoading, refetch, isFetching } = useQuery<{ logs: LogEntry[]; totalCount: number }>({
    queryKey: ["logs", category, level],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (level !== "ALL") params.set("level", level);
      const res = await fetch(`/api/logs?${params.toString()}`);
      if (!res.ok) throw new Error("Error al cargar la bitácora.");
      return res.json();
    },
    refetchInterval: 10000,
  });

  function exportCsv() {
    const rows = data?.logs ?? [];
    if (!rows.length) return;
    const header = ["fecha_hora", "nodo", "categoria", "nivel", "mensaje", "metadatos"];
    const lines = rows.map((r) =>
      [r.createdAt, r.deviceId, r.category, r.level, r.message, r.metadataJson ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bitacora-tt-2027-a165-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
            <span className="badge badge-guinda">RF-05 · RN-03</span>
            <span className="badge badge-success" style={{ gap: 4 }}>
              <ShieldCheck size={12} /> Solo eventos trazables (sin señal cruda)
            </span>
          </div>
          <h1 className="page-title">Registro de Eventos y Trazabilidad</h1>
          <p className="page-subtitle">
            Historial cronológico de caídas confirmadas, cancelaciones manuales, envíos, reintentos Flash NVS y auditoría RNF-04.
          </p>
        </div>

        <div className="toolbar">
          <button className="btn btn-ghost" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={15} /> Actualizar
          </button>
          <button className="btn btn-primary" onClick={exportCsv} disabled={!data?.logs?.length}>
            <Download size={15} /> Exportar CSV
          </button>
        </div>
      </div>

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
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <ScrollText size={18} color="var(--color-guinda)" />
            <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>
              Eventos registrados ({data?.totalCount ?? 0})
            </h2>
          </div>

          <div className="toolbar">
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="ALL">Todas las categorías</option>
              {Object.entries(LOG_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select className="select" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="ALL">Todos los niveles</option>
              <option value="CRITICAL">Crítico</option>
              <option value="WARNING">Advertencia</option>
              <option value="SUCCESS">Éxito</option>
              <option value="INFO">Informativo</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="skeleton" style={{ height: 200 }} />
        ) : !data?.logs?.length ? (
          <p style={{ color: "var(--color-text-muted)", fontSize: "var(--text-sm)", textAlign: "center", padding: "var(--space-6)" }}>
            No hay eventos registrados con los filtros actuales.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Marca temporal</th>
                  <th>Nodo</th>
                  <th>Categoría</th>
                  <th>Nivel</th>
                  <th>Descripción</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: "var(--text-xs)" }}>
                      {formatDateTimeEs(log.createdAt)}
                    </td>
                    <td style={{ fontWeight: 600, fontSize: "var(--text-xs)", whiteSpace: "nowrap" }}>
                      {log.deviceId}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <span className="badge badge-neutral">
                        {LOG_CATEGORY_LABELS[log.category] ?? log.category}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${LEVEL_BADGE[log.level] ?? "badge-neutral"}`}>
                        {log.level}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: "var(--text-sm)" }}>{log.message}</div>
                      {log.metadataJson && (
                        <code style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>
                          {log.metadataJson}
                        </code>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
