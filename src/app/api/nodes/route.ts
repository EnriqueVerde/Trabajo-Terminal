import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  newLocalId,
  saveLocalStore,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

const ALLOWED_NODE_STATUSES = new Set([
  "MONITOREANDO",
  "PRE_ALERTA",
  "EMERGENCIA",
  "SIN_CONEXION",
]);

export async function GET() {
  if (!shouldSkipDbTemporarily()) {
    try {
      const nodes = await prisma.edgeNode.findMany({
        orderBy: { deviceId: "asc" },
        include: {
          _count: {
            select: {
              alerts: true,
              logs: true,
            },
          },
        },
      });

      const activeAlertsByNode = await prisma.fallAlert.groupBy({
        by: ["nodeId"],
        where: { status: "ACTIVA" },
        _count: { _all: true },
      });

      const activeMap = new Map(activeAlertsByNode.map((r) => [r.nodeId, r._count._all]));
      const enriched = nodes.map((n) => ({
        ...n,
        activeAlertsCount: activeMap.get(n.id) ?? 0,
      }));

      return NextResponse.json({ nodes: enriched });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("GET /api/nodes error:", err);
        return NextResponse.json({ error: "No se pudo consultar el estado de los nodos Edge." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const nodes = store.nodes
    .slice()
    .sort((a, b) => a.deviceId.localeCompare(b.deviceId))
    .map((n) => ({
      ...n,
      activeAlertsCount: store.alerts.filter((a) => a.nodeId === n.id && a.status === "ACTIVA").length,
      _count: {
        alerts: store.alerts.filter((a) => a.nodeId === n.id).length,
        logs: store.logs.filter((l) => l.nodeId === n.id).length,
      },
    }));

  return NextResponse.json({ nodes, storage: "local-fallback" });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const deviceId =
    typeof body.device_id === "string" && body.device_id.trim()
      ? body.device_id.trim()
      : "ESP32-TT-001";
  const batteryPct =
    typeof body.battery_pct === "number" && Number.isFinite(body.battery_pct)
      ? Math.min(100, Math.max(0, Math.round(body.battery_pct)))
      : undefined;
  const wifiConnected = typeof body.wifi_connected === "boolean" ? body.wifi_connected : undefined;
  const i2cCalibrated = typeof body.i2c_calibrated === "boolean" ? body.i2c_calibrated : undefined;
  const heapUsagePct =
    typeof body.heap_usage_pct === "number" && Number.isFinite(body.heap_usage_pct)
      ? Math.min(100, Math.max(0, Number(body.heap_usage_pct.toFixed(1))))
      : undefined;
  const lastLatencyMs =
    typeof body.last_latency_ms === "number" && Number.isFinite(body.last_latency_ms)
      ? Math.max(0, Number(body.last_latency_ms.toFixed(1)))
      : undefined;
  const pendingNvsCount =
    typeof body.pending_nvs_count === "number" && Number.isFinite(body.pending_nvs_count)
      ? Math.max(0, Math.floor(body.pending_nvs_count))
      : undefined;
  const rawStatus =
    typeof body.status === "string" ? body.status.trim().toUpperCase() : undefined;
  const status =
    rawStatus && ALLOWED_NODE_STATUSES.has(rawStatus)
      ? rawStatus
      : wifiConnected === false
        ? "SIN_CONEXION"
        : undefined;

  if (!shouldSkipDbTemporarily()) {
    try {
      const existing = await prisma.edgeNode.findUnique({ where: { deviceId } });
      const node = await prisma.edgeNode.upsert({
        where: { deviceId },
        update: {
          ...(batteryPct !== undefined ? { batteryPct } : {}),
          ...(wifiConnected !== undefined ? { wifiConnected } : {}),
          ...(i2cCalibrated !== undefined ? { i2cCalibrated } : {}),
          ...(heapUsagePct !== undefined ? { heapUsagePct } : {}),
          ...(lastLatencyMs !== undefined ? { lastLatencyMs } : {}),
          ...(pendingNvsCount !== undefined ? { pendingNvsCount } : {}),
          ...(status !== undefined ? { status } : {}),
          lastSeenAt: new Date(),
        },
        create: {
          deviceId,
          alias: typeof body.alias === "string" && body.alias.trim() ? body.alias.trim() : `Nodo ${deviceId}`,
          patientAlias:
            typeof body.patient_alias === "string" && body.patient_alias.trim()
              ? body.patient_alias.trim()
              : `Adulto Mayor — ${deviceId}`,
          batteryPct: batteryPct ?? 100,
          wifiConnected: wifiConnected ?? true,
          i2cCalibrated: i2cCalibrated ?? true,
          heapUsagePct: heapUsagePct ?? 24.0,
          lastLatencyMs: lastLatencyMs ?? 18.0,
          pendingNvsCount: pendingNvsCount ?? 0,
          status: status ?? "MONITOREANDO",
        },
      });

      if (typeof body.log_message === "string" && body.log_message.trim()) {
        await prisma.eventLog.create({
          data: {
            nodeId: node.id,
            deviceId: node.deviceId,
            category:
              typeof body.log_category === "string" ? body.log_category.trim().toUpperCase() : "CONECTIVIDAD",
            level: typeof body.log_level === "string" ? body.log_level.trim().toUpperCase() : "INFO",
            message: body.log_message.trim(),
            metadataJson: JSON.stringify({
              battery_pct: node.batteryPct,
              wifi_connected: node.wifiConnected,
              i2c_calibrated: node.i2cCalibrated,
              pending_nvs_count: node.pendingNvsCount,
            }),
          },
        });
      } else if (existing && wifiConnected !== undefined && existing.wifiConnected !== wifiConnected) {
        await prisma.eventLog.create({
          data: {
            nodeId: node.id,
            deviceId: node.deviceId,
            category: "CONECTIVIDAD",
            level: wifiConnected ? "SUCCESS" : "WARNING",
            message: wifiConnected
              ? `Enlace Wi-Fi restablecido en ${node.deviceId}.`
              : `Enlace Wi-Fi perdido en ${node.deviceId}; detección local autónoma en curso (RNF-05).`,
            metadataJson: JSON.stringify({ pending_nvs_count: node.pendingNvsCount }),
          },
        });
      }

      return NextResponse.json({ node });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("POST /api/nodes error:", err);
        return NextResponse.json({ error: "No se pudo actualizar el nodo Edge." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const nowIso = new Date().toISOString();
  let node = store.nodes.find((n) => n.deviceId === deviceId);
  const prevWifi = node?.wifiConnected;

  if (!node) {
    node = {
      id: newLocalId("node"),
      deviceId,
      alias: typeof body.alias === "string" && body.alias.trim() ? body.alias.trim() : `Nodo ${deviceId}`,
      patientAlias:
        typeof body.patient_alias === "string" && body.patient_alias.trim()
          ? body.patient_alias.trim()
          : `Adulto Mayor — ${deviceId}`,
      hardwareModel: 'Elecrow CrowPanel 2.01" HMI ESP32-S3',
      imuModel: "MPU-6050 (I2C 400 kHz, 200 Hz)",
      batteryPct: batteryPct ?? 100,
      wifiConnected: wifiConnected ?? true,
      i2cCalibrated: i2cCalibrated ?? true,
      firmwareVersion: "v1.0.0-tt2",
      svmLoaded: true,
      heapUsagePct: heapUsagePct ?? 24.0,
      lastLatencyMs: lastLatencyMs ?? 18.0,
      pendingNvsCount: pendingNvsCount ?? 0,
      status: status ?? "MONITOREANDO",
      lastSeenAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.nodes.push(node);
  } else {
    if (batteryPct !== undefined) node.batteryPct = batteryPct;
    if (wifiConnected !== undefined) node.wifiConnected = wifiConnected;
    if (i2cCalibrated !== undefined) node.i2cCalibrated = i2cCalibrated;
    if (heapUsagePct !== undefined) node.heapUsagePct = heapUsagePct;
    if (lastLatencyMs !== undefined) node.lastLatencyMs = lastLatencyMs;
    if (pendingNvsCount !== undefined) node.pendingNvsCount = pendingNvsCount;
    if (status !== undefined) node.status = status;
    node.lastSeenAt = nowIso;
    node.updatedAt = nowIso;
  }

  if (typeof body.log_message === "string" && body.log_message.trim()) {
    store.logs.unshift({
      id: newLocalId("log"),
      nodeId: node.id,
      deviceId: node.deviceId,
      category:
        typeof body.log_category === "string" ? body.log_category.trim().toUpperCase() : "CONECTIVIDAD",
      level: typeof body.log_level === "string" ? body.log_level.trim().toUpperCase() : "INFO",
      message: body.log_message.trim(),
      metadataJson: JSON.stringify({
        battery_pct: node.batteryPct,
        wifi_connected: node.wifiConnected,
        i2c_calibrated: node.i2cCalibrated,
        pending_nvs_count: node.pendingNvsCount,
      }),
      createdAt: nowIso,
    });
  } else if (prevWifi !== undefined && wifiConnected !== undefined && prevWifi !== wifiConnected) {
    store.logs.unshift({
      id: newLocalId("log"),
      nodeId: node.id,
      deviceId: node.deviceId,
      category: "CONECTIVIDAD",
      level: wifiConnected ? "SUCCESS" : "WARNING",
      message: wifiConnected
        ? `Enlace Wi-Fi restablecido en ${node.deviceId}.`
        : `Enlace Wi-Fi perdido en ${node.deviceId}; detección local autónoma en curso (RNF-05).`,
      metadataJson: JSON.stringify({ pending_nvs_count: node.pendingNvsCount }),
      createdAt: nowIso,
    });
  }

  saveLocalStore();
  return NextResponse.json({ node, storage: "local-fallback" });
}
