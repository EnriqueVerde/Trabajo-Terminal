import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const level = searchParams.get("level");
  const deviceId = searchParams.get("deviceId");
  const limitParam = Number(searchParams.get("limit") ?? "150");
  const take = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 300) : 150;

  if (!shouldSkipDbTemporarily()) {
    try {
      const where: Record<string, string> = {};
      if (category && category !== "ALL") where.category = category;
      if (level && level !== "ALL") where.level = level;
      if (deviceId && deviceId !== "ALL") where.deviceId = deviceId;

      const [logs, totalCount] = await Promise.all([
        prisma.eventLog.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take,
        }),
        prisma.eventLog.count({ where }),
      ]);

      return NextResponse.json({ logs, totalCount });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("GET /api/logs error:", err);
        return NextResponse.json({ error: "No se pudo consultar la bitácora de eventos." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const filtered = store.logs
    .filter((l) => (!category || category === "ALL" ? true : l.category === category))
    .filter((l) => (!level || level === "ALL" ? true : l.level === level))
    .filter((l) => (!deviceId || deviceId === "ALL" ? true : l.deviceId === deviceId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return NextResponse.json({
    logs: filtered.slice(0, take),
    totalCount: filtered.length,
    storage: "local-fallback",
  });
}
