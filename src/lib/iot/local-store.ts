import crypto from "crypto";
import fs from "fs";
import path from "path";

export type LocalUser = {
  id: string;
  email: string;
  name: string;
};

export type LocalNode = {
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
  createdAt: string;
  updatedAt: string;
};

export type LocalAlert = {
  id: string;
  nodeId: string;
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
  createdAt: string;
};

export type LocalLog = {
  id: string;
  nodeId: string | null;
  deviceId: string;
  category: string;
  level: string;
  message: string;
  metadataJson: string | null;
  createdAt: string;
};

export type LocalNotificationTarget = {
  id: string;
  name: string;
  role: string;
  priorityOrder: number;
  channel: string;
  ntfyTopic: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

type LocalSession = {
  token: string;
  userId: string;
  expiresAt: string;
};

type StoreData = {
  users: Array<LocalUser & { passwordPlain: string; role: string }>;
  sessions: LocalSession[];
  nodes: LocalNode[];
  alerts: LocalAlert[];
  logs: LocalLog[];
  notificationTargets: LocalNotificationTarget[];
};

const STORE_FILE = path.join(process.cwd(), ".local-data", "tt-local-fallback-store.json");

const globalForFallback = globalThis as unknown as {
  __ttFallbackStore?: StoreData;
  __ttDbDownUntil?: number;
};

export function isDbConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const msg = "message" in err && typeof err.message === "string" ? err.message : "";
  const code = "code" in err && typeof err.code === "string" ? err.code : "";
  return (
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P2021" ||
    msg.includes("Can't reach database server") ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("Access denied") ||
    msg.includes("does not exist")
  );
}

export function shouldSkipDbTemporarily(): boolean {
  return Boolean(globalForFallback.__ttDbDownUntil && Date.now() < globalForFallback.__ttDbDownUntil);
}

export function markDbTemporarilyUnavailable() {
  // Evita esperar timeouts repetidos de Prisma por 30 s cuando MySQL no está corriendo.
  globalForFallback.__ttDbDownUntil = Date.now() + 30_000;
}

function buildInitialStore(): StoreData {
  const now = Date.now();
  const t1 = new Date(now - 5 * 60 * 1000).toISOString();
  const t2 = new Date(now - 42 * 60 * 1000).toISOString();
  const t3 = new Date(now - 3 * 60 * 60 * 1000).toISOString();
  const t4 = new Date(now - 9 * 60 * 60 * 1000).toISOString();

  const node1: LocalNode = {
    id: "node-demo-1",
    deviceId: "ESP32-TT-001",
    alias: "Nodo Lumbar Principal (L3-L5 · Demo)",
    patientAlias: "Adulto Mayor — USR-AM-01 (Simulado)",
    hardwareModel: 'Elecrow CrowPanel 2.01" HMI ESP32-S3',
    imuModel: "MPU-6050 (I2C 400 kHz, 200 Hz)",
    batteryPct: 86,
    wifiConnected: true,
    i2cCalibrated: true,
    firmwareVersion: "v1.0.0-tt2",
    svmLoaded: true,
    heapUsagePct: 24.8,
    lastLatencyMs: 17.6,
    pendingNvsCount: 0,
    status: "EMERGENCIA",
    lastSeenAt: new Date(now - 4 * 60 * 1000).toISOString(),
    createdAt: t4,
    updatedAt: t1,
  };

  const node2: LocalNode = {
    id: "node-demo-2",
    deviceId: "ESP32-TT-002",
    alias: "Nodo Prototipo Laboratorio ESCOM (Demo)",
    patientAlias: "Receptor de Prueba — PH-06 (Simulado)",
    hardwareModel: 'Elecrow CrowPanel 2.01" HMI ESP32-S3',
    imuModel: "MPU-6050 (I2C 400 kHz, 200 Hz)",
    batteryPct: 94,
    wifiConnected: true,
    i2cCalibrated: true,
    firmwareVersion: "v1.0.0-tt2-lab",
    svmLoaded: true,
    heapUsagePct: 22.1,
    lastLatencyMs: 15.2,
    pendingNvsCount: 0,
    status: "MONITOREANDO",
    lastSeenAt: new Date(now - 45 * 1000).toISOString(),
    createdAt: t4,
    updatedAt: t1,
  };

  const alerts: LocalAlert[] = [
    {
      id: "alert-demo-1",
      nodeId: node1.id,
      deviceId: node1.deviceId,
      userIdentifier: "USR-AM-01",
      eventType: "CAIDA_CONFIRMADA",
      severity: "CRITICA",
      status: "ACTIVA",
      channel: "HTTP_WIFI",
      preAlertSeconds: 30,
      cancelledManually: false,
      retryCount: 0,
      rawSignalIncluded: false,
      privacyVerified: true,
      occurredAt: t1,
      receivedAt: new Date(Date.parse(t1) + 650).toISOString(),
      acknowledgedAt: null,
      acknowledgedBy: null,
      notes: null,
      createdAt: t1,
      payloadJson: JSON.stringify(
        {
          device_id: "ESP32-TT-001",
          user_id: "USR-AM-01",
          timestamp: t1,
          event_type: "CAIDA_CONFIRMADA",
          severity: "CRITICA",
          channel: "HTTP_WIFI",
          pre_alert_s: 30,
          cancelled_manually: false,
          retry_count: 0,
          privacy_mode: "EDGE_ONLY_NO_RAW_SIGNAL",
        },
        null,
        2
      ),
    },
    {
      id: "alert-demo-2",
      nodeId: node1.id,
      deviceId: node1.deviceId,
      userIdentifier: "USR-AM-01",
      eventType: "CAIDA_CANCELADA",
      severity: "MEDIA",
      status: "CANCELADA",
      channel: "HTTP_WIFI",
      preAlertSeconds: 30,
      cancelledManually: true,
      retryCount: 0,
      rawSignalIncluded: false,
      privacyVerified: true,
      occurredAt: t2,
      receivedAt: new Date(Date.parse(t2) + 410).toISOString(),
      acknowledgedAt: t2,
      acknowledgedBy: "Usuario portador (Pantalla HMI)",
      notes: "Alarma abortada manualmente dentro de la ventana de 30 s (CU-03 / RN-01).",
      createdAt: t2,
      payloadJson: JSON.stringify(
        {
          device_id: "ESP32-TT-001",
          user_id: "USR-AM-01",
          timestamp: t2,
          event_type: "CAIDA_CANCELADA",
          severity: "MEDIA",
          channel: "HTTP_WIFI",
          pre_alert_s: 30,
          cancelled_manually: true,
          retry_count: 0,
          privacy_mode: "EDGE_ONLY_NO_RAW_SIGNAL",
        },
        null,
        2
      ),
    },
    {
      id: "alert-demo-3",
      nodeId: node2.id,
      deviceId: node2.deviceId,
      userIdentifier: "SE06-SIM",
      eventType: "REINTENTO_NVS",
      severity: "ALTA",
      status: "ATENDIDA",
      channel: "HTTP_WIFI",
      preAlertSeconds: 30,
      cancelledManually: false,
      retryCount: 2,
      rawSignalIncluded: false,
      privacyVerified: true,
      occurredAt: t3,
      receivedAt: new Date(Date.parse(t3) + 18500).toISOString(),
      acknowledgedAt: new Date(Date.parse(t3) + 120000).toISOString(),
      acknowledgedBy: "Familiar / Personal Médico (Demo)",
      notes: "Escenario simulado PH-05: alerta retenida en Flash NVS durante desconexión Wi-Fi y entregada al reconectar.",
      createdAt: t3,
      payloadJson: JSON.stringify(
        {
          device_id: "ESP32-TT-002",
          user_id: "SE06-SIM",
          timestamp: t3,
          event_type: "REINTENTO_NVS",
          severity: "ALTA",
          channel: "HTTP_WIFI",
          pre_alert_s: 30,
          cancelled_manually: false,
          retry_count: 2,
          privacy_mode: "EDGE_ONLY_NO_RAW_SIGNAL",
        },
        null,
        2
      ),
    },
    {
      id: "alert-demo-4",
      nodeId: node2.id,
      deviceId: node2.deviceId,
      userIdentifier: "SA01-F01-SIM",
      eventType: "CAIDA_CONFIRMADA",
      severity: "CRITICA",
      status: "ATENDIDA",
      channel: "MQTT_WIFI",
      preAlertSeconds: 30,
      cancelledManually: false,
      retryCount: 0,
      rawSignalIncluded: false,
      privacyVerified: true,
      occurredAt: t4,
      receivedAt: new Date(Date.parse(t4) + 520).toISOString(),
      acknowledgedAt: new Date(Date.parse(t4) + 95000).toISOString(),
      acknowledgedBy: "Familiar / Personal Médico (Demo)",
      notes: "Escenario simulado PH-06: validación de recepción JSON sin señal cruda (SisFall F01).",
      createdAt: t4,
      payloadJson: JSON.stringify(
        {
          device_id: "ESP32-TT-002",
          user_id: "SA01-F01-SIM",
          timestamp: t4,
          event_type: "CAIDA_CONFIRMADA",
          severity: "CRITICA",
          channel: "MQTT_WIFI",
          pre_alert_s: 30,
          cancelled_manually: false,
          retry_count: 0,
          privacy_mode: "EDGE_ONLY_NO_RAW_SIGNAL",
        },
        null,
        2
      ),
    },
  ];

  const logs: LocalLog[] = [
    {
      id: "log-demo-1",
      nodeId: node1.id,
      deviceId: node1.deviceId,
      category: "CAIDA_CONFIRMADA",
      level: "CRITICAL",
      message: "Caída confirmada (demo) tras expirar ventana de 30 s; alerta transmitida sin señal cruda (CU-04 / RNF-04).",
      metadataJson: JSON.stringify({ channel: "HTTP_WIFI", severity: "CRITICA", privacy_verified: true }),
      createdAt: t1,
    },
    {
      id: "log-demo-2",
      nodeId: node1.id,
      deviceId: node1.deviceId,
      category: "ALARMA_CANCELADA",
      level: "INFO",
      message: "Usuario portador pulsó «Cancelar» en pantalla táctil antes de expirar la ventana de 30 s (CU-03).",
      metadataJson: JSON.stringify({ elapsed_seconds: 9, rule: "RN-01" }),
      createdAt: t2,
    },
    {
      id: "log-demo-3",
      nodeId: node2.id,
      deviceId: node2.deviceId,
      category: "REINTENTO_ENVIO",
      level: "SUCCESS",
      message: "Reenvío exitoso desde búfer Flash NVS tras reconexión Wi-Fi (intento #2, PH-05).",
      metadataJson: JSON.stringify({ retry_count: 2, raw_signal_included: false }),
      createdAt: new Date(Date.parse(t3) + 18500).toISOString(),
    },
    {
      id: "log-demo-4",
      nodeId: node2.id,
      deviceId: node2.deviceId,
      category: "ALERTA_PENDIENTE_NVS",
      level: "WARNING",
      message: "Enlace Wi-Fi interrumpido durante evento confirmado; alerta guardada en Flash NVS (RNF-05).",
      metadataJson: JSON.stringify({ retry_policy: "exponential_backoff", nvs_queue: 1 }),
      createdAt: t3,
    },
    {
      id: "log-demo-5",
      nodeId: node1.id,
      deviceId: node1.deviceId,
      category: "CALIBRACION_IMU",
      level: "SUCCESS",
      message: "Calibración de postura de referencia y bus I2C (400 kHz) completada en MPU-6050.",
      metadataJson: JSON.stringify({ sample_rate_hz: 200, svm_support_vectors: 188, svm_bytes: 6076 }),
      createdAt: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const envTopic = (process.env.NTFY_TOPIC || "").trim();

  return {
    users: [
      {
        id: "user-demo-1",
        email: "demo@trabajoterminal.local",
        name: "Enrique Ramírez Verde",
        role: "INGENIERIA_TT",
        passwordPlain: "demo1234",
      },
    ],
    sessions: [],
    nodes: [node1, node2],
    alerts,
    logs,
    notificationTargets: [
      {
        id: "target-cuidador",
        name: "Cuidador Principal",
        role: "CUIDADOR",
        priorityOrder: 1,
        channel: "NTFY",
        ntfyTopic: envTopic,
        enabled: true,
        createdAt: t4,
        updatedAt: t4,
      },
      {
        id: "target-responsable",
        name: "Persona Responsable",
        role: "RESPONSABLE",
        priorityOrder: 2,
        channel: "NTFY",
        ntfyTopic: "",
        enabled: true,
        createdAt: t4,
        updatedAt: t4,
      },
      {
        id: "target-medico",
        name: "Doctor / Paramédico",
        role: "MEDICO_PARAMEDICO",
        priorityOrder: 3,
        channel: "NTFY",
        ntfyTopic: "",
        enabled: true,
        createdAt: t4,
        updatedAt: t4,
      },
    ],
  };
}

export function getLocalStore(): StoreData {
  if (globalForFallback.__ttFallbackStore) {
    if (!Array.isArray(globalForFallback.__ttFallbackStore.notificationTargets)) {
      globalForFallback.__ttFallbackStore.notificationTargets = buildInitialStore().notificationTargets;
      saveLocalStore();
    }
    return globalForFallback.__ttFallbackStore;
  }

  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as StoreData;
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.alerts)) {
        if (!Array.isArray(parsed.notificationTargets)) {
          parsed.notificationTargets = buildInitialStore().notificationTargets;
        }
        globalForFallback.__ttFallbackStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Reconstruye el estado inicial si el archivo temporal está corrupto
  }

  const initial = buildInitialStore();
  globalForFallback.__ttFallbackStore = initial;
  saveLocalStore();
  return initial;
}

export function saveLocalStore() {
  if (!globalForFallback.__ttFallbackStore) return;
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(globalForFallback.__ttFallbackStore, null, 2), "utf8");
  } catch {
    // Si falla escritura en disco, mantiene estado en memoria
  }
}

export function newLocalId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString("hex")}`;
}
