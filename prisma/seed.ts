import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@trabajoterminal.local";
const DEMO_PASSWORD = "demo1234";

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      passwordHash,
      name: "Familiar / Personal Médico (Demo)",
    },
  });

  const node1 = await prisma.edgeNode.upsert({
    where: { deviceId: "ESP32-TT-001" },
    update: {},
    create: {
      deviceId: "ESP32-TT-001",
      alias: "Nodo Lumbar Principal (L3-L5)",
      patientAlias: "Adulto Mayor — USR-AM-01",
      hardwareModel: "Elecrow CrowPanel 2.01\" HMI ESP32-S3",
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
      lastSeenAt: new Date(Date.now() - 4 * 60 * 1000),
    },
  });

  const node2 = await prisma.edgeNode.upsert({
    where: { deviceId: "ESP32-TT-002" },
    update: {},
    create: {
      deviceId: "ESP32-TT-002",
      alias: "Nodo Prototipo Laboratorio ESCOM",
      patientAlias: "Receptor de Prueba — PH-06",
      hardwareModel: "Elecrow CrowPanel 2.01\" HMI ESP32-S3",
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
      lastSeenAt: new Date(Date.now() - 45 * 1000),
    },
  });

  const existingAlerts = await prisma.fallAlert.count();
  if (existingAlerts === 0) {
    const now = Date.now();
    const t1 = new Date(now - 5 * 60 * 1000);
    const t2 = new Date(now - 42 * 60 * 1000);
    const t3 = new Date(now - 3 * 60 * 60 * 1000);
    const t4 = new Date(now - 9 * 60 * 60 * 1000);

    await prisma.fallAlert.createMany({
      data: [
        {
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
          receivedAt: new Date(t1.getTime() + 650),
          payloadJson: JSON.stringify(
            {
              device_id: "ESP32-TT-001",
              user_id: "USR-AM-01",
              timestamp: t1.toISOString(),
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
          receivedAt: new Date(t2.getTime() + 410),
          acknowledgedAt: t2,
          acknowledgedBy: "Usuario portador (Pantalla HMI)",
          notes: "Alarma abortada manualmente dentro de la ventana de 30 s (CU-03 / RN-01).",
          payloadJson: JSON.stringify(
            {
              device_id: "ESP32-TT-001",
              user_id: "USR-AM-01",
              timestamp: t2.toISOString(),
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
          receivedAt: new Date(t3.getTime() + 18500),
          acknowledgedAt: new Date(t3.getTime() + 2 * 60 * 1000),
          acknowledgedBy: user.name,
          notes: "Prueba PH-05: alerta retenida en Flash NVS durante desconexión Wi-Fi y entregada al reconectar.",
          payloadJson: JSON.stringify(
            {
              device_id: "ESP32-TT-002",
              user_id: "SE06-SIM",
              timestamp: t3.toISOString(),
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
          receivedAt: new Date(t4.getTime() + 520),
          acknowledgedAt: new Date(t4.getTime() + 95 * 1000),
          acknowledgedBy: user.name,
          notes: "Prueba PH-06: validación de recepción de trama JSON sin señal cruda (SisFall F01).",
          payloadJson: JSON.stringify(
            {
              device_id: "ESP32-TT-002",
              user_id: "SA01-F01-SIM",
              timestamp: t4.toISOString(),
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
      ],
    });
  }

  const existingLogs = await prisma.eventLog.count();
  if (existingLogs === 0) {
    const now = Date.now();
    await prisma.eventLog.createMany({
      data: [
        {
          nodeId: node1.id,
          deviceId: node1.deviceId,
          category: "CALIBRACION_IMU",
          level: "SUCCESS",
          message: "Calibración de postura de referencia y bus I2C (400 kHz) completada en MPU-6050.",
          metadataJson: JSON.stringify({ sample_rate_hz: 200, svm_support_vectors: 188, svm_bytes: 6076 }),
          createdAt: new Date(now - 6 * 60 * 60 * 1000),
        },
        {
          nodeId: node2.id,
          deviceId: node2.deviceId,
          category: "ALERTA_PENDIENTE_NVS",
          level: "WARNING",
          message: "Enlace Wi-Fi interrumpido durante evento confirmado; alerta guardada en Flash NVS (RNF-05).",
          metadataJson: JSON.stringify({ retry_policy: "exponential_backoff", nvs_queue: 1 }),
          createdAt: new Date(now - 3 * 60 * 60 * 1000),
        },
        {
          nodeId: node2.id,
          deviceId: node2.deviceId,
          category: "REINTENTO_ENVIO",
          level: "SUCCESS",
          message: "Reenvío exitoso desde búfer Flash NVS tras reconexión Wi-Fi (intento #2, PH-05).",
          metadataJson: JSON.stringify({ retry_count: 2, raw_signal_included: false }),
          createdAt: new Date(now - 3 * 60 * 60 * 1000 + 18500),
        },
        {
          nodeId: node1.id,
          deviceId: node1.deviceId,
          category: "ALARMA_CANCELADA",
          level: "INFO",
          message: "Usuario portador pulsó «Cancelar» en pantalla táctil antes de expirar la ventana de 30 s (CU-03).",
          metadataJson: JSON.stringify({ elapsed_seconds: 9, rule: "RN-01" }),
          createdAt: new Date(now - 42 * 60 * 1000),
        },
        {
          nodeId: node1.id,
          deviceId: node1.deviceId,
          category: "CAIDA_CONFIRMADA",
          level: "CRITICAL",
          message: "Caída confirmada por KFSM + SVM RBF tras expirar ventana de 30 s; alerta transmitida sin señal cruda (CU-04 / RNF-04).",
          metadataJson: JSON.stringify({ channel: "HTTP_WIFI", severity: "CRITICA", privacy_verified: true }),
          createdAt: new Date(now - 5 * 60 * 1000),
        },
      ],
    });
  }

  const existingTargets = await prisma.notificationTarget.count();
  if (existingTargets === 0) {
    await prisma.notificationTarget.createMany({
      data: [
        {
          name: "Cuidador Principal",
          role: "CUIDADOR",
          priorityOrder: 1,
          channel: "NTFY",
          ntfyTopic: process.env.NTFY_TOPIC || "",
          enabled: true,
        },
        {
          name: "Persona Responsable",
          role: "RESPONSABLE",
          priorityOrder: 2,
          channel: "NTFY",
          ntfyTopic: "",
          enabled: true,
        },
        {
          name: "Doctor / Paramédico",
          role: "MEDICO_PARAMEDICO",
          priorityOrder: 3,
          channel: "NTFY",
          ntfyTopic: "",
          enabled: true,
        },
      ],
    });
  }

  console.log(`Seed TT 2027-A165 listo: ${user.email} / ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
