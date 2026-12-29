import { ShieldAlert } from "lucide-react";

export function ClinicalDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="disclaimer-banner"
      role="note"
      style={compact ? { padding: "var(--space-2) var(--space-3)" } : undefined}
    >
      <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2, color: "var(--color-guinda)" }} />
      <div>
        <strong style={{ color: "var(--color-text-primary)" }}>
          Aviso de alcance y responsabilidad clínica (RN-02):
        </strong>{" "}
        Este sistema IoT (TT 2027-A165) es una herramienta de asistencia para alerta temprana ante caídas.
        No constituye un dispositivo médico certificado, no emite diagnósticos ni sustituye la atención o
        supervisión médica profesional.
      </div>
    </div>
  );
}
