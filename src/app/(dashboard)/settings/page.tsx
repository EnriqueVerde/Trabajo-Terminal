"use client";

import { Copy, ShieldCheck, Terminal, UserCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/auth.store";
import { ClinicalDisclaimer } from "@/components/iot/ClinicalDisclaimer";
import { MobileNtfyCard } from "@/components/iot/MobileNtfyCard";

const TEST_POWERSHELL = `Invoke-RestMethod -Uri "http://localhost:3200/api/alerts" -Method Post -ContentType "application/json" -Body '{"device_id":"ESP32-TT-001","user_id":"USR-AM-01","event_type":"CAIDA_CONFIRMADA","severity":"CRITICA","channel":"HTTP_WIFI"}'`;

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);

  function copySnippet(text: string) {
    navigator.clipboard?.writeText(text);
    toast.success("Comando copiado al portapapeles.");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="badge badge-guinda" style={{ marginBottom: 4 }}>Configuración del Receptor Web</span>
          <h1 className="page-title">Configuración y Parámetros del Sistema</h1>
          <p className="page-subtitle">
            Perfil del destinatario de alertas (familiar / personal médico) y políticas operativas de TT 2027-A165.
          </p>
        </div>
      </div>

      <MobileNtfyCard />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "var(--space-5)" }}>
        <div className="card" style={{ padding: "var(--space-6)" }}>
          <h2 style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-lg)", display: "flex", alignItems: "center", gap: 8 }}>
            <UserCircle size={18} color="var(--color-guinda)" /> Destinatario Autenticado
          </h2>
          <div className="input-group">
            <label className="input-label">Nombre / Rol receptor</label>
            <input className="input" style={{ paddingLeft: "var(--space-3)" }} defaultValue={user?.name} disabled />
          </div>
          <div className="input-group">
            <label className="input-label">Correo electrónico</label>
            <input className="input" style={{ paddingLeft: "var(--space-3)" }} defaultValue={user?.email} disabled />
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
            Sesión segura mediante cookie <code>httpOnly</code> y tabla <code>Session</code> en MySQL (vigencia 7 días).
          </div>
        </div>

        <div className="card" style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)", display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={18} color="var(--color-success)" /> Reglas de Negocio Activas
          </h2>

          <div style={{ fontSize: "var(--text-sm)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "var(--space-2) 0", borderBottom: "1px solid var(--color-border)" }}>
              <span>Ventana de cancelación manual (RN-01)</span>
              <strong>30 segundos</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "var(--space-2) 0", borderBottom: "1px solid var(--color-border)" }}>
              <span>Filtro anti-señal cruda (RNF-04)</span>
              <span className="badge badge-success">Estricto (Activo)</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "var(--space-2) 0", borderBottom: "1px solid var(--color-border)" }}>
              <span>Trazabilidad de eventos (RN-03)</span>
              <span className="badge badge-success">MySQL + CSV</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "var(--space-2) 0" }}>
              <span>Frecuencia nominal IMU (Sección 14.5)</span>
              <strong>200 Hz (Δt = 5 ms)</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: "var(--space-6)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)", marginBottom: "var(--space-3)" }}>
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)", display: "flex", alignItems: "center", gap: 8 }}>
            <Terminal size={18} color="var(--color-guinda)" /> Prueba rápida desde consola (PowerShell)
          </h2>
          <button className="btn btn-ghost" style={{ fontSize: "var(--text-xs)" }} onClick={() => copySnippet(TEST_POWERSHELL)}>
            <Copy size={13} /> Copiar comando
          </button>
        </div>
        <p style={{ margin: "0 0 var(--space-3)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
          Envía una trama JSON simulando al nodo ESP32-S3 hacia el receptor local en <code>http://localhost:3200/api/alerts</code>:
        </p>
        <pre className="code-block">{TEST_POWERSHELL}</pre>
      </div>

      <ClinicalDisclaimer />
    </div>
  );
}
