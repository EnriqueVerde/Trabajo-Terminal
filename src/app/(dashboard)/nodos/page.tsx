"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Battery,
  CheckCircle2,
  Cpu,
  HardDrive,
  RefreshCw,
  Wifi,
  WifiOff,
  Wrench,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { NODE_STATUS_META, formatDateTimeEs } from "@/lib/iot/privacy";

type EdgeNodeItem = {
  id: string;
  deviceId: string;
  alias: string;
  patientAlias: string;
  hardwareModel: string;
  imuModel: string;
  batteryPct: number;
  wifiConnected: boolean;
  i2cCalibrated: boolean;
  firmwareVersion: string;
  svmLoaded: boolean;
  heapUsagePct: number;
  lastLatencyMs: number;
  pendingNvsCount: number;
  status: string;
  lastSeenAt: string;
  activeAlertsCount: number;
  _count: { alerts: number; logs: number };
};

export default function NodosPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch, isFetching } = useQuery<{ nodes: EdgeNodeItem[] }>({
    queryKey: ["nodes"],
    queryFn: async () => {
      const res = await fetch("/api/nodes");
      if (!res.ok) throw new Error("Error al consultar los nodos.");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const heartbeatMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo actualizar el nodo.");
      return json;
    },
    onSuccess: () => {
      toast.success("Telemetría operativa del nodo Edge actualizada.");
      queryClient.invalidateQueries({ queryKey: ["nodes"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Error al actualizar el nodo.");
    },
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
            <span className="badge badge-guinda">RF-01 · RNF-01 · RNF-02 · RNF-05</span>
            <span className="badge badge-info">Ubicación anatómica: Cintura L3-L5</span>
          </div>
          <h1 className="page-title">Estado del Nodo Edge (ESP32-S3 + MPU-6050)</h1>
          <p className="page-subtitle">
            Supervisión operativa de batería, enlace Wi-Fi/NVS, calibración I2C, memoria SRAM y latencia de inferencia local.
          </p>
        </div>

        <button className="btn btn-ghost" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={15} /> Actualizar telemetría
        </button>
      </div>

      {/* Tarjetas de nodos */}
      {isLoading ? (
        <div className="skeleton" style={{ height: 220 }} />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "var(--space-5)" }}>
          {(data?.nodes ?? []).map((node) => {
            const st = NODE_STATUS_META[node.status] ?? { label: node.status, badgeClass: "badge-neutral" };
            const estHours = ((node.batteryPct / 100) * 7.2).toFixed(1);
            const heapColor = node.heapUsagePct < 60 ? "var(--color-success)" : "var(--color-danger)";
            const latColor = node.lastLatencyMs < 250 ? "var(--color-success)" : "var(--color-danger)";

            return (
              <div key={node.id} className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-2)" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                      <Cpu size={18} color="var(--color-guinda)" />
                      <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>{node.alias}</h2>
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", marginTop: 2 }}>
                      {node.deviceId} · {node.patientAlias} · Firmware {node.firmwareVersion}
                    </div>
                  </div>
                  <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                </div>

                <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
                  <div><strong>Plataforma:</strong> {node.hardwareModel}</div>
                  <div><strong>Unidad inercial:</strong> {node.imuModel}</div>
                  <div><strong>Último latido:</strong> {formatDateTimeEs(node.lastSeenAt)}</div>
                </div>

                {/* Indicadores RF-01 */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-3)" }}>
                  <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)", marginBottom: 6 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Battery size={14} /> Batería LiPo 1000 mAh
                      </span>
                      <strong>{node.batteryPct} %</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${node.batteryPct}%`,
                          background: node.batteryPct > 25 ? "var(--color-success)" : "var(--color-danger)",
                        }}
                      />
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                      ≈ {estHours} h estimadas (138.8 mA típico, Tabla 10)
                    </div>
                  </div>

                  <div style={{ padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)", marginBottom: 6 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <HardDrive size={14} /> SRAM Heap (RNF-02)
                      </span>
                      <strong style={{ color: heapColor }}>{node.heapUsagePct} %</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, node.heapUsagePct)}%`, background: heapColor }}
                      />
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                      Límite &lt; 60 % de 512 KB (Ventana 1.8 % + SVM 1.2 %)
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", fontSize: "var(--text-xs)" }}>
                  <span className={`badge ${node.wifiConnected ? "badge-success" : "badge-warning"}`} style={{ gap: 4 }}>
                    {node.wifiConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
                    {node.wifiConnected ? "Wi-Fi conectado" : `Sin Wi-Fi · NVS (${node.pendingNvsCount})`}
                  </span>
                  <span className={`badge ${node.i2cCalibrated ? "badge-success" : "badge-warning"}`} style={{ gap: 4 }}>
                    <CheckCircle2 size={12} />
                    {node.i2cCalibrated ? "I2C 400 kHz calibrado" : "Requiere calibración"}
                  </span>
                  <span className="badge badge-info" style={{ gap: 4 }}>
                    <Clock size={12} />
                    Latencia: <strong style={{ color: latColor }}>{node.lastLatencyMs} ms</strong> (&lt; 250 ms)
                  </span>
                  <span className="badge badge-neutral">
                    SVM: 188 vectores (6,076 B)
                  </span>
                </div>

                {/* Acciones de prueba PH-03 / PH-05 */}
                <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: "var(--space-3)", display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: "var(--text-xs)", padding: "6px 10px" }}
                    disabled={heartbeatMutation.isPending}
                    onClick={() =>
                      heartbeatMutation.mutate({
                        device_id: node.deviceId,
                        wifi_connected: !node.wifiConnected,
                        pending_nvs_count: node.wifiConnected ? 1 : 0,
                        status: node.wifiConnected ? "SIN_CONEXION" : "MONITOREANDO",
                      })
                    }
                  >
                    {node.wifiConnected ? "Simular corte Wi-Fi (PH-05)" : "Reconectar Wi-Fi"}
                  </button>

                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: "var(--text-xs)", padding: "6px 10px" }}
                    disabled={heartbeatMutation.isPending}
                    onClick={() =>
                      heartbeatMutation.mutate({
                        device_id: node.deviceId,
                        i2c_calibrated: true,
                        log_category: "CALIBRACION_IMU",
                        log_level: "SUCCESS",
                        log_message: `Recalibración estática de postura y sesgo de giroscopio en ${node.deviceId} (MPU-6050, 200 Hz).`,
                      })
                    }
                  >
                    <Wrench size={13} /> Registrar calibración IMU
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Arquitectura Dual-Core FreeRTOS (Sección 14.4) */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <h2 style={{ margin: "0 0 var(--space-2)", fontSize: "var(--text-lg)" }}>
          Asignación de Núcleos FreeRTOS y Especificación del Prototipo (Sección 14.4 · Tabla 9 y 26)
        </h2>
        <p style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
          Afinidad de núcleo fija sobre Xtensa LX7 dual-core (240 MHz) con colas <code>xQueueSend</code> sin bloqueo y semáforo mutex para el estado global de alarma.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
          <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)", background: "var(--color-bg-secondary)" }}>
            <span className="badge badge-guinda" style={{ marginBottom: 8 }}>Core 0 — Tiempo Real Estricto</span>
            <ul style={{ margin: "8px 0 0", paddingLeft: "1.2rem", fontSize: "var(--text-sm)", lineHeight: 1.7 }}>
              <li>Interrupción <em>Data Ready</em> cada <strong>5 ms (200 Hz)</strong>.</li>
              <li>Lectura por ráfaga I2C Fast Mode (400 kHz, 14 bytes contiguos).</li>
              <li>Conversión física (g y rad/s) + compensación de sesgo estático.</li>
              <li>Dos Filtros de Kalman Lineales desacoplados (Pitch y Roll) con R adaptativa.</li>
              <li>Envío no bloqueante a cola FreeRTOS hacia Core 1.</li>
            </ul>
          </div>

          <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)", background: "var(--color-bg-secondary)" }}>
            <span className="badge badge-info" style={{ marginBottom: 8 }}>Core 1 — Clasificación, HMI y Red</span>
            <ul style={{ margin: "8px 0 0", paddingLeft: "1.2rem", fontSize: "var(--text-sm)", lineHeight: 1.7 }}>
              <li>Búfer circular de 400 muestras (2.0 s, 9.4 KB en <code>float32_t</code>).</li>
              <li>Máquina de Estados Finitos (KFSM) + extracción de 7 características.</li>
              <li>Inferencia SVM RBF (188 vectores de soporte, 6,076 bytes).</li>
              <li>Pantalla táctil IPS 2.01&quot; (pre-alerta 30 s + botón «Cancelar»).</li>
              <li>Envío JSON Wi-Fi (HTTP/MQTT), respaldo BLE y cola Flash NVS.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
