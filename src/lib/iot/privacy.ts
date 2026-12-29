/**
 * Utilidades de dominio y validación de privacidad RNF-04 para TT 2027-A165.
 * Política RNF-04 / PH-06: La señal inercial cruda jamás abandona el nodo Edge;
 * las tramas transmitidas al receptor web solo contienen identificador, hora,
 * tipo de evento, severidad y metadatos operativos del envío.
 */

export const FORBIDDEN_RAW_SIGNAL_KEYS = [
  "raw_signal",
  "rawSignal",
  "samples",
  "imu_samples",
  "imuSamples",
  "accelerometer",
  "gyroscope",
  "acelerometro",
  "giroscopio",
  "ax",
  "ay",
  "az",
  "gx",
  "gy",
  "gz",
  "wx",
  "wy",
  "wz",
  "adxl345",
  "itg3200",
  "mma8451q",
  "mpu6050_raw",
] as const;

export function detectRawSignalKeys(payload: unknown): string[] {
  const found = new Set<string>();
  const forbiddenSet = new Set<string>(FORBIDDEN_RAW_SIGNAL_KEYS.map((k) => k.toLowerCase()));

  function walk(node: unknown, depth = 0) {
    if (!node || typeof node !== "object" || depth > 5) return;
    if (Array.isArray(node)) {
      for (const item of node.slice(0, 20)) walk(item, depth + 1);
      return;
    }
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (forbiddenSet.has(key.toLowerCase())) {
        found.add(key);
      }
      if (value && typeof value === "object") {
        walk(value, depth + 1);
      }
    }
  }

  walk(payload);
  return Array.from(found);
}

export const ALERT_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; description: string }
> = {
  ACTIVA: {
    label: "Activa",
    badgeClass: "badge-danger",
    description: "Emergencia confirmada sin atender",
  },
  EN_ATENCION: {
    label: "En atención",
    badgeClass: "badge-warning",
    description: "Familiar o personal médico en seguimiento",
  },
  ATENDIDA: {
    label: "Atendida",
    badgeClass: "badge-success",
    description: "Incidente verificado y cerrado",
  },
  CANCELADA: {
    label: "Cancelada (CU-03)",
    badgeClass: "badge-neutral",
    description: "Abortada manualmente dentro de 30 s",
  },
  PENDIENTE_REENVIO: {
    label: "Pendiente NVS",
    badgeClass: "badge-warning",
    description: "Retenida por desconexión Wi-Fi",
  },
};

export const SEVERITY_META: Record<string, { label: string; badgeClass: string }> = {
  CRITICA: { label: "Crítica", badgeClass: "badge-danger" },
  ALTA: { label: "Alta", badgeClass: "badge-warning" },
  MEDIA: { label: "Media", badgeClass: "badge-info" },
  BAJA: { label: "Baja", badgeClass: "badge-neutral" },
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  CAIDA_CONFIRMADA: "Caída confirmada (SVM)",
  CAIDA_CANCELADA: "Pre-alerta cancelada",
  REINTENTO_NVS: "Caída confirmada (Reenvío NVS)",
};

export const NODE_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  MONITOREANDO: { label: "Monitoreando (200 Hz)", badgeClass: "badge-success" },
  PRE_ALERTA: { label: "Pre-alerta (30 s)", badgeClass: "badge-warning" },
  EMERGENCIA: { label: "Emergencia activa", badgeClass: "badge-danger" },
  SIN_CONEXION: { label: "Sin enlace Wi-Fi (Local activo)", badgeClass: "badge-warning" },
};

export const LOG_CATEGORY_LABELS: Record<string, string> = {
  CAIDA_CONFIRMADA: "Caída confirmada",
  ALARMA_CANCELADA: "Alarma cancelada",
  ALERTA_ENVIADA: "Alerta enviada",
  ALERTA_PENDIENTE_NVS: "Retenida en Flash NVS",
  REINTENTO_ENVIO: "Reintento de envío",
  ALERTA_ATENDIDA: "Alerta atendida",
  CALIBRACION_IMU: "Calibración IMU / I2C",
  CONECTIVIDAD: "Conectividad Wi-Fi / BLE",
  PRIVACIDAD_RNF04: "Control privacidad RNF-04",
};

export function formatDateTimeEs(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}
