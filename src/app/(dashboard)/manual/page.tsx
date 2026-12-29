"use client";

import { useState } from "react";
import { BookOpen, Copy, Cpu, HeartHandshake, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { ClinicalDisclaimer } from "@/components/iot/ClinicalDisclaimer";

const SAMPLE_ALERT_JSON = `{
  "device_id": "ESP32-TT-001",
  "user_id": "USR-AM-01",
  "timestamp": "2026-12-28T23:55:00.000Z",
  "event_type": "CAIDA_CONFIRMADA",
  "severity": "CRITICA",
  "channel": "HTTP_WIFI",
  "pre_alert_s": 30,
  "cancelled_manually": false,
  "retry_count": 0
}`;

const SAMPLE_HEARTBEAT_JSON = `{
  "device_id": "ESP32-TT-001",
  "battery_pct": 85,
  "wifi_connected": true,
  "i2c_calibrated": true,
  "heap_usage_pct": 24.5,
  "last_latency_ms": 17.8,
  "pending_nvs_count": 0,
  "status": "MONITOREANDO"
}`;

export default function ManualPage() {
  const [tab, setTab] = useState<"usuario" | "cuidador" | "esp32">("usuario");

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copiado al portapapeles.`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
            <span className="badge badge-guinda">Sección 18.3 · Documentación Operativa</span>
            <span className="badge badge-info">TT 2027-A165 · ESCOM-IPN</span>
          </div>
          <h1 className="page-title">Manual de Usuario e Integración del Nodo</h1>
          <p className="page-subtitle">
            Guía práctica de operación del dispositivo lumbar, atención de alertas web y contrato JSON del firmware ESP32-S3.
          </p>
        </div>
      </div>

      <ClinicalDisclaimer />

      {/* Selector de pestañas */}
      <div className="toolbar">
        <button
          className={`btn ${tab === "usuario" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("usuario")}
        >
          <UserCheck size={15} /> Guía para el Adulto Mayor
        </button>
        <button
          className={`btn ${tab === "cuidador" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("cuidador")}
        >
          <HeartHandshake size={15} /> Familiar / Personal Médico
        </button>
        <button
          className={`btn ${tab === "esp32" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("esp32")}
        >
          <Cpu size={15} /> Integración Firmware ESP32 (API)
        </button>
      </div>

      {tab === "usuario" && (
        <div className="card" style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)", display: "flex", alignItems: "center", gap: 8 }}>
            <BookOpen size={18} color="var(--color-guinda)" /> Uso diario del dispositivo vestible (Cintura L3-L5)
          </h2>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "var(--space-4)" }}>
            <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <strong>1. Colocación correcta (Región lumbar L3-L5)</strong>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-secondary)", marginBottom: 0 }}>
                Sujete firmemente el encapsulado con el clip en el cinturón a la altura de la cintura. El modelo fue entrenado con el sensor cerca del centro de masa corporal; no debe portarse suelto en bolsillos ni en la muñeca.
              </p>
            </div>

            <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <strong>2. Encendido y calibración (RF-01)</strong>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-secondary)", marginBottom: 0 }}>
                Al encender el dispositivo, permanezca de pie y quieto por 3 segundos para establecer la postura vertical de referencia. Verifique en la pantalla táctil el ícono de batería, Wi-Fi y sensor calibrado.
              </p>
            </div>

            <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <strong>3. Ventana de cancelación de 30 s (RN-01 / CU-03)</strong>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-secondary)", marginBottom: 0 }}>
                Ante un movimiento detectado como caída, el dispositivo emite un tono audible y muestra una cuenta regresiva de <strong>30 segundos</strong> en rojo. Si se trata de una falsa alarma y se encuentra bien, pulse <strong>«Cancelar»</strong> en la pantalla para abortar el envío.
              </p>
            </div>

            <div style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <strong>4. Alerta autónoma y privacidad (CU-04 / RNF-04)</strong>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-secondary)", marginBottom: 0 }}>
                Si los 30 segundos concluyen sin cancelación, el nodo envía automáticamente el aviso al familiar o personal médico. Sus movimientos diarios nunca salen del dispositivo: no hay cámaras ni transmisión continua a la nube.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === "cuidador" && (
        <div className="card" style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Protocolo de atención en el panel web (RF-06)</h2>
          <ol style={{ margin: 0, paddingLeft: "1.3rem", fontSize: "var(--text-sm)", lineHeight: 1.8, color: "var(--color-text-primary)" }}>
            <li>
              <strong>Recepción de alerta activa:</strong> Cuando llega una alerta confirmada, aparece un aviso rojo en el{" "}
              <em>Centro de Monitoreo</em>, un contador en la campana superior y una fila con estado <strong>Activa</strong> en{" "}
              <em>Alertas de Emergencia</em>.
            </li>
            <li>
              <strong>Confirmación de seguimiento:</strong> Pulse <strong>«Atender»</strong> para cambiar el estado a{" "}
              <em>En atención</em> y comuníquese de inmediato con el adulto mayor o acuda a verificar su estado.
            </li>
            <li>
              <strong>Cierre documentado (RN-03):</strong> Al confirmar la situación, abra el detalle de la alerta, registre una breve nota operativa y seleccione <strong>«Marcar como atendida»</strong>. El evento queda guardado en la bitácora trazable.
            </li>
            <li>
              <strong>Alertas con etiqueta «Reenvío NVS» (PH-05):</strong> Indican que el nodo detectó la caída durante un corte de Wi-Fi, retuvo el evento en su memoria no volátil Flash NVS y lo transmitió automáticamente al reconectar. Verifique la hora original del evento (<code>occurredAt</code>).
            </li>
          </ol>
        </div>
      )}

      {tab === "esp32" && (
        <div className="card" style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
            <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>Contrato HTTP/JSON para el Nodo ESP32-S3</h2>
            <span className="badge badge-success" style={{ gap: 4 }}>
              <ShieldCheck size={13} /> RNF-04 aplicado en servidor
            </span>
          </div>

          <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-text-secondary)" }}>
            El servidor rechaza con código <code>400 Bad Request</code> cualquier trama que incluya campos de señal cruda
            (<code>raw_signal</code>, <code>samples</code>, <code>ax</code>, <code>ay</code>, <code>az</code>, <code>gx</code>, etc.) y registra el incidente en la bitácora de privacidad.
          </p>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <strong style={{ fontSize: "var(--text-sm)" }}>1. Envío de alerta confirmada o cancelada — <code>POST /api/alerts</code></strong>
              <button className="btn btn-ghost" style={{ padding: "4px 10px", fontSize: "var(--text-xs)" }} onClick={() => copyText(SAMPLE_ALERT_JSON, "JSON de alerta")}>
                <Copy size={13} /> Copiar JSON
              </button>
            </div>
            <pre className="code-block">{SAMPLE_ALERT_JSON}</pre>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <strong style={{ fontSize: "var(--text-sm)" }}>2. Latido operativo del nodo (RF-01) — <code>POST /api/nodes</code></strong>
              <button className="btn btn-ghost" style={{ padding: "4px 10px", fontSize: "var(--text-xs)" }} onClick={() => copyText(SAMPLE_HEARTBEAT_JSON, "JSON de telemetría")}>
                <Copy size={13} /> Copiar JSON
              </button>
            </div>
            <pre className="code-block">{SAMPLE_HEARTBEAT_JSON}</pre>
          </div>
        </div>
      )}

      {/* Ficha académica */}
      <div className="card" style={{ padding: "var(--space-5)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
        <strong style={{ color: "var(--color-text-primary)" }}>Créditos Institucionales — Trabajo Terminal 2027-A165 (IPN · ESCOM)</strong>
        <div style={{ marginTop: 6, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--space-3)" }}>
          <div><strong>Título:</strong> Diseño de una arquitectura de datos para sistemas IoT de asistencia geriátrica</div>
          <div><strong>Autores:</strong> Anuar Francisco Garnica Muñoz · Enrique Ramírez Verde</div>
          <div><strong>Directores:</strong> Dr. Daniel Jiménez Alcántar · Dr. Hugo Díaz Sánchez</div>
        </div>
      </div>
    </div>
  );
}
