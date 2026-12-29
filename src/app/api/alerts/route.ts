import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { detectRawSignalKeys } from "@/lib/iot/privacy";
import { dispatchMobileAlert, type MobileDeliveryResult } from "@/lib/iot/notify";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  newLocalId,
  saveLocalStore,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

const ALLOWED_EVENT_TYPES = new Set(["CAIDA_CONFIRMADA", "CAIDA_CANCELADA", "REINTENTO_NVS"]);
const ALLOWED_SEVERITIES = new Set(["CRITICA", "ALTA", "MEDIA", "BAJA"]);
const ALLOWED_CHANNELS = new Set(["HTTP_WIFI", "MQTT_WIFI", "BLE_BACKUP"]);

function queryLocalAlerts(status: string | null, severity: string | null, deviceId: string | null, take: number) {
  const store = getLocalStore();
  const nodeMap = new Map(store.nodes.map((n) => [n.id, n]));
  const filtered = store.alerts
    .filter((a) => (!status || status === "ALL" ? true : a.status === status))
    .filter((a) => (!severity || severity === "ALL" ? true : a.severity === severity))
    .filter((a) => (!deviceId || deviceId === "ALL" ? true : a.deviceId === deviceId))
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt))
    .slice(0, take)
    .map((a) => {
      const node = nodeMap.get(a.nodeId);
      return {
        ...a,
        node: node
          ? {
              alias: node.alias,
              patientAlias: node.patientAlias,
              batteryPct: node.batteryPct,
              wifiConnected: node.wifiConnected,
            }
          : undefined,
      };
    });

  const totalCount = store.alerts.length;
  const activeCount = store.alerts.filter((a) => a.status === "ACTIVA").length;
  const inProgressCount = store.alerts.filter((a) => a.status === "EN_ATENCION").length;
  const attendedCount = store.alerts.filter((a) => a.status === "ATENDIDA").length;
  const cancelledCount = store.alerts.filter((a) => a.status === "CANCELADA").length;
  const privacyOkCount = store.alerts.filter((a) => !a.rawSignalIncluded && a.privacyVerified).length;

  return {
    alerts: filtered,
    summary: {
      totalCount,
      activeCount,
      inProgressCount,
      attendedCount,
      cancelledCount,
      privacyCompliantPct: totalCount === 0 ? 100 : Math.round((privacyOkCount / totalCount) * 1000) / 10,
    },
    storage: "local-fallback",
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const severity = searchParams.get("severity");
  const deviceId = searchParams.get("deviceId");
  const limitParam = Number(searchParams.get("limit") ?? "100");
  const take = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 100;

  if (!shouldSkipDbTemporarily()) {
    try {
      const where: Record<string, string> = {};
      if (status && status !== "ALL") where.status = status;
      if (severity && severity !== "ALL") where.severity = severity;
      if (deviceId && deviceId !== "ALL") where.deviceId = deviceId;

      const [alerts, totalCount, activeCount, inProgressCount, attendedCount, cancelledCount, privacyOkCount] =
        await Promise.all([
          prisma.fallAlert.findMany({
            where,
            include: {
              node: {
                select: {
                  alias: true,
                  patientAlias: true,
                  batteryPct: true,
                  wifiConnected: true,
                },
              },
            },
            orderBy: { receivedAt: "desc" },
            take,
          }),
          prisma.fallAlert.count(),
          prisma.fallAlert.count({ where: { status: "ACTIVA" } }),
          prisma.fallAlert.count({ where: { status: "EN_ATENCION" } }),
          prisma.fallAlert.count({ where: { status: "ATENDIDA" } }),
          prisma.fallAlert.count({ where: { status: "CANCELADA" } }),
          prisma.fallAlert.count({ where: { rawSignalIncluded: false, privacyVerified: true } }),
        ]);

      return NextResponse.json({
        alerts,
        summary: {
          totalCount,
          activeCount,
          inProgressCount,
          attendedCount,
          cancelledCount,
          privacyCompliantPct: totalCount === 0 ? 100 : Math.round((privacyOkCount / totalCount) * 1000) / 10,
        },
      });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("GET /api/alerts error:", err);
        return NextResponse.json({ error: "No se pudieron consultar las alertas." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  return NextResponse.json(queryLocalAlerts(status, severity, deviceId, take));
}

/**
 * Endpoint receptor de tramas JSON desde el nodo Edge ESP32-S3 (CU-04 / RF-04 / RF-06 / PH-06).
 * Verifica estrictamente RNF-04: rechaza cualquier mensaje que incluya señales crudas de la IMU.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const deviceId =
    typeof body.device_id === "string" && body.device_id.trim()
      ? body.device_id.trim()
      : "ESP32-TT-001";

  // Política RNF-04 / PH-06: prohibido transmitir señales crudas
  const forbiddenKeys = detectRawSignalKeys(body);
  if (forbiddenKeys.length > 0) {
    const rejectMsg = `Trama rechazada por política RNF-04: contiene campos de señal cruda (${forbiddenKeys.join(", ")}).`;
    if (!shouldSkipDbTemporarily()) {
      await prisma.eventLog
        .create({
          data: {
            deviceId,
            category: "PRIVACIDAD_RNF04",
            level: "WARNING",
            message: rejectMsg,
            metadataJson: JSON.stringify({ rejected_keys: forbiddenKeys }),
          },
        })
        .catch(() => {
          markDbTemporarilyUnavailable();
          const store = getLocalStore();
          store.logs.unshift({
            id: newLocalId("log"),
            nodeId: null,
            deviceId,
            category: "PRIVACIDAD_RNF04",
            level: "WARNING",
            message: rejectMsg,
            metadataJson: JSON.stringify({ rejected_keys: forbiddenKeys }),
            createdAt: new Date().toISOString(),
          });
          saveLocalStore();
        });
    } else {
      const store = getLocalStore();
      store.logs.unshift({
        id: newLocalId("log"),
        nodeId: null,
        deviceId,
        category: "PRIVACIDAD_RNF04",
        level: "WARNING",
        message: rejectMsg,
        metadataJson: JSON.stringify({ rejected_keys: forbiddenKeys }),
        createdAt: new Date().toISOString(),
      });
      saveLocalStore();
    }

    return NextResponse.json(
      {
        error:
          "Trama rechazada por política de privacidad RNF-04: no se permite enviar señales inerciales crudas al servidor.",
        rejected_keys: forbiddenKeys,
      },
      { status: 400 }
    );
  }

  const userIdentifier =
    typeof body.user_id === "string" && body.user_id.trim() ? body.user_id.trim() : "USR-AM-01";
  const rawEventType =
    typeof body.event_type === "string" ? body.event_type.trim().toUpperCase() : "CAIDA_CONFIRMADA";
  const eventType = ALLOWED_EVENT_TYPES.has(rawEventType) ? rawEventType : "CAIDA_CONFIRMADA";
  const rawSeverity =
    typeof body.severity === "string" ? body.severity.trim().toUpperCase() : "CRITICA";
  const severity = ALLOWED_SEVERITIES.has(rawSeverity) ? rawSeverity : "CRITICA";
  const rawChannel =
    typeof body.channel === "string" ? body.channel.trim().toUpperCase() : "HTTP_WIFI";
  const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : "HTTP_WIFI";
  const cancelledManually = Boolean(body.cancelled_manually) || eventType === "CAIDA_CANCELADA";
  const retryCount =
    typeof body.retry_count === "number" && Number.isFinite(body.retry_count) && body.retry_count >= 0
      ? Math.floor(body.retry_count)
      : 0;
  const preAlertSeconds =
    typeof body.pre_alert_s === "number" && Number.isFinite(body.pre_alert_s)
      ? Math.max(0, Math.floor(body.pre_alert_s))
      : 30;
  const parsedTimestamp =
    typeof body.timestamp === "string" && !Number.isNaN(Date.parse(body.timestamp))
      ? new Date(body.timestamp)
      : new Date();
  const initialStatus = cancelledManually ? "CANCELADA" : "ACTIVA";

  const sanitizedPayload = {
    device_id: deviceId,
    user_id: userIdentifier,
    timestamp: parsedTimestamp.toISOString(),
    event_type: eventType,
    severity,
    channel,
    pre_alert_s: preAlertSeconds,
    cancelled_manually: cancelledManually,
    retry_count: retryCount,
    privacy_mode: "EDGE_ONLY_NO_RAW_SIGNAL",
  };

  const logCategory = cancelledManually
    ? "ALARMA_CANCELADA"
    : retryCount > 0 || eventType === "REINTENTO_NVS"
      ? "REINTENTO_ENVIO"
      : "CAIDA_CONFIRMADA";
  const logLevel = cancelledManually ? "INFO" : "CRITICAL";
  const logMessage = cancelledManually
    ? `Pre-alerta cancelada manualmente en ${deviceId} antes de expirar la ventana de ${preAlertSeconds} s (CU-03).`
    : retryCount > 0
      ? `Alerta reenviada desde búfer Flash NVS por ${deviceId} tras ${retryCount} reintento(s) (PH-05 / RNF-05).`
      : `Caída confirmada recibida desde ${deviceId} (${userIdentifier}, severidad ${severity}) sin señal cruda (CU-04 / RNF-04).`;

  const notesText =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim()
      : cancelledManually
        ? "Pre-alerta cancelada por el portador dentro de la ventana de 30 s (CU-03 / RN-01)."
        : null;

  if (!shouldSkipDbTemporarily()) {
    try {
      const node = await prisma.edgeNode.upsert({
        where: { deviceId },
        update: {
          lastSeenAt: new Date(),
          wifiConnected: true,
          status: cancelledManually ? "MONITOREANDO" : "EMERGENCIA",
          pendingNvsCount: 0,
        },
        create: {
          deviceId,
          alias: `Nodo Edge ${deviceId}`,
          patientAlias: `Adulto Mayor — ${userIdentifier}`,
          status: cancelledManually ? "MONITOREANDO" : "EMERGENCIA",
          wifiConnected: true,
          i2cCalibrated: true,
        },
      });

      const alert = await prisma.fallAlert.create({
        data: {
          nodeId: node.id,
          deviceId,
          userIdentifier,
          eventType,
          severity,
          status: initialStatus,
          channel,
          preAlertSeconds,
          cancelledManually,
          retryCount,
          rawSignalIncluded: false,
          privacyVerified: true,
          occurredAt: parsedTimestamp,
          payloadJson: JSON.stringify(sanitizedPayload, null, 2),
          notes: notesText,
          acknowledgedAt: cancelledManually ? new Date() : null,
          acknowledgedBy: cancelledManually ? "Usuario portador (Pantalla HMI)" : null,
        },
      });

      await prisma.eventLog.create({
        data: {
          nodeId: node.id,
          deviceId,
          category: logCategory,
          level: logLevel,
          message: logMessage,
          metadataJson: JSON.stringify({
            alert_id: alert.id,
            channel,
            retry_count: retryCount,
            privacy_verified: true,
          }),
        },
      });

      let mobileNotifications: MobileDeliveryResult[] = [];
      if (!cancelledManually) {
        const targets = await prisma.notificationTarget.findMany({
          where: { enabled: true },
          orderBy: { priorityOrder: "asc" },
        });
        mobileNotifications = await dispatchMobileAlert(
          {
            alertId: alert.id,
            deviceId,
            userIdentifier,
            eventType,
            severity,
            channel,
            retryCount,
            occurredAt: parsedTimestamp.toISOString(),
          },
          targets
        );
        if (mobileNotifications.length > 0) {
          const okCount = mobileNotifications.filter((r) => r.ok).length;
          await prisma.eventLog.create({
            data: {
              nodeId: node.id,
              deviceId,
              category: "ALERTA_ENVIADA",
              level: okCount > 0 ? "SUCCESS" : "WARNING",
              message: `Notificación push móvil (ntfy) despachada: ${okCount}/${mobileNotifications.length} entrega(s) confirmada(s).`,
              metadataJson: JSON.stringify({ alert_id: alert.id, deliveries: mobileNotifications }),
            },
          });
        }
      }

      return NextResponse.json(
        { alert, privacy_verified: true, mobile_notifications: mobileNotifications },
        { status: 201 }
      );
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("POST /api/alerts error:", err);
        return NextResponse.json({ error: "Error al registrar la alerta." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  // Fallback local
  const store = getLocalStore();
  const nowIso = new Date().toISOString();
  let node = store.nodes.find((n) => n.deviceId === deviceId);
  if (!node) {
    node = {
      id: newLocalId("node"),
      deviceId,
      alias: `Nodo Edge ${deviceId}`,
      patientAlias: `Adulto Mayor — ${userIdentifier}`,
      hardwareModel: 'Elecrow CrowPanel 2.01" HMI ESP32-S3',
      imuModel: "MPU-6050 (I2C 400 kHz, 200 Hz)",
      batteryPct: 90,
      wifiConnected: true,
      i2cCalibrated: true,
      firmwareVersion: "v1.0.0-tt2",
      svmLoaded: true,
      heapUsagePct: 24.0,
      lastLatencyMs: 18.0,
      pendingNvsCount: 0,
      status: cancelledManually ? "MONITOREANDO" : "EMERGENCIA",
      lastSeenAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.nodes.push(node);
  } else {
    node.lastSeenAt = nowIso;
    node.updatedAt = nowIso;
    node.wifiConnected = true;
    node.status = cancelledManually ? "MONITOREANDO" : "EMERGENCIA";
    node.pendingNvsCount = 0;
  }

  const alert = {
    id: newLocalId("alert"),
    nodeId: node.id,
    deviceId,
    userIdentifier,
    eventType,
    severity,
    status: initialStatus,
    channel,
    preAlertSeconds,
    cancelledManually,
    retryCount,
    rawSignalIncluded: false,
    privacyVerified: true,
    occurredAt: parsedTimestamp.toISOString(),
    receivedAt: nowIso,
    payloadJson: JSON.stringify(sanitizedPayload, null, 2),
    notes: notesText,
    acknowledgedAt: cancelledManually ? nowIso : null,
    acknowledgedBy: cancelledManually ? "Usuario portador (Pantalla HMI)" : null,
    createdAt: nowIso,
  };
  store.alerts.unshift(alert);

  store.logs.unshift({
    id: newLocalId("log"),
    nodeId: node.id,
    deviceId,
    category: logCategory,
    level: logLevel,
    message: logMessage,
    metadataJson: JSON.stringify({
      alert_id: alert.id,
      channel,
      retry_count: retryCount,
      privacy_verified: true,
    }),
    createdAt: nowIso,
  });

  let mobileNotifications: MobileDeliveryResult[] = [];
  if (!cancelledManually) {
    mobileNotifications = await dispatchMobileAlert(
      {
        alertId: alert.id,
        deviceId,
        userIdentifier,
        eventType,
        severity,
        channel,
        retryCount,
        occurredAt: parsedTimestamp.toISOString(),
      },
      store.notificationTargets
    );
    if (mobileNotifications.length > 0) {
      const okCount = mobileNotifications.filter((r) => r.ok).length;
      store.logs.unshift({
        id: newLocalId("log"),
        nodeId: node.id,
        deviceId,
        category: "ALERTA_ENVIADA",
        level: okCount > 0 ? "SUCCESS" : "WARNING",
        message: `Notificación push móvil (ntfy) despachada: ${okCount}/${mobileNotifications.length} entrega(s) confirmada(s).`,
        metadataJson: JSON.stringify({ alert_id: alert.id, deliveries: mobileNotifications }),
        createdAt: new Date().toISOString(),
      });
    }
  }

  saveLocalStore();
  return NextResponse.json(
    { alert, privacy_verified: true, mobile_notifications: mobileNotifications, storage: "local-fallback" },
    { status: 201 }
  );
}
