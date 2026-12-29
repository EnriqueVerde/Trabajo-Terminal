import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

export async function GET() {
  if (!shouldSkipDbTemporarily()) {
    try {
      const [nodes, recentAlerts, recentLogs, activeAlertsCount, totalAlertsCount, privacyOkCount] =
        await Promise.all([
          prisma.edgeNode.findMany({ orderBy: { deviceId: "asc" } }),
          prisma.fallAlert.findMany({
            orderBy: { receivedAt: "desc" },
            take: 6,
            include: {
              node: { select: { alias: true, patientAlias: true } },
            },
          }),
          prisma.eventLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 6,
          }),
          prisma.fallAlert.count({ where: { status: "ACTIVA" } }),
          prisma.fallAlert.count(),
          prisma.fallAlert.count({ where: { rawSignalIncluded: false, privacyVerified: true } }),
        ]);

      const avgLatencyMs =
        nodes.length > 0
          ? Number((nodes.reduce((acc, n) => acc + n.lastLatencyMs, 0) / nodes.length).toFixed(1))
          : 0;
      const maxHeapUsagePct = nodes.length > 0 ? Math.max(...nodes.map((n) => n.heapUsagePct)) : 0;
      const onlineNodesCount = nodes.filter((n) => n.wifiConnected).length;
      const totalPendingNvs = nodes.reduce((acc, n) => acc + n.pendingNvsCount, 0);

      return NextResponse.json({
        kpis: {
          activeAlertsCount,
          totalAlertsCount,
          nodesCount: nodes.length,
          onlineNodesCount,
          avgLatencyMs,
          maxHeapUsagePct,
          totalPendingNvs,
          privacyCompliantPct:
            totalAlertsCount === 0 ? 100 : Number(((privacyOkCount / totalAlertsCount) * 100).toFixed(1)),
        },
        nodes,
        recentAlerts,
        recentLogs,
      });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("GET /api/overview error:", err);
        return NextResponse.json({ error: "No se pudo cargar el resumen del sistema IoT." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const nodes = store.nodes.slice().sort((a, b) => a.deviceId.localeCompare(b.deviceId));
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const recentAlerts = store.alerts
    .slice()
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt))
    .slice(0, 6)
    .map((a) => ({
      ...a,
      node: nodeMap.get(a.nodeId)
        ? { alias: nodeMap.get(a.nodeId)!.alias, patientAlias: nodeMap.get(a.nodeId)!.patientAlias }
        : undefined,
    }));
  const recentLogs = store.logs
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 6);

  const activeAlertsCount = store.alerts.filter((a) => a.status === "ACTIVA").length;
  const totalAlertsCount = store.alerts.length;
  const privacyOkCount = store.alerts.filter((a) => !a.rawSignalIncluded && a.privacyVerified).length;
  const avgLatencyMs =
    nodes.length > 0
      ? Number((nodes.reduce((acc, n) => acc + n.lastLatencyMs, 0) / nodes.length).toFixed(1))
      : 0;
  const maxHeapUsagePct = nodes.length > 0 ? Math.max(...nodes.map((n) => n.heapUsagePct)) : 0;
  const onlineNodesCount = nodes.filter((n) => n.wifiConnected).length;
  const totalPendingNvs = nodes.reduce((acc, n) => acc + n.pendingNvsCount, 0);

  return NextResponse.json({
    kpis: {
      activeAlertsCount,
      totalAlertsCount,
      nodesCount: nodes.length,
      onlineNodesCount,
      avgLatencyMs,
      maxHeapUsagePct,
      totalPendingNvs,
      privacyCompliantPct:
        totalAlertsCount === 0 ? 100 : Number(((privacyOkCount / totalAlertsCount) * 100).toFixed(1)),
    },
    nodes,
    recentAlerts,
    recentLogs,
    storage: "local-fallback",
  });
}
