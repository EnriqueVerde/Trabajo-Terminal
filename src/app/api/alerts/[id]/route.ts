import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  newLocalId,
  saveLocalStore,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

const ALLOWED_STATUSES = new Set(["ACTIVA", "EN_ATENCION", "ATENDIDA", "CANCELADA"]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const nextStatus =
    typeof body.status === "string" ? body.status.trim().toUpperCase() : undefined;
  if (nextStatus && !ALLOWED_STATUSES.has(nextStatus)) {
    return NextResponse.json({ error: "Estado de alerta no válido." }, { status: 400 });
  }

  if (!shouldSkipDbTemporarily()) {
    try {
      const existing = await prisma.fallAlert.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json({ error: "Alerta no encontrada." }, { status: 404 });
      }

      const notes = typeof body.notes === "string" ? body.notes.trim() : existing.notes;
      const isResolved = nextStatus === "ATENDIDA" || nextStatus === "CANCELADA";

      const updated = await prisma.fallAlert.update({
        where: { id },
        data: {
          status: nextStatus ?? existing.status,
          notes,
          acknowledgedAt: isResolved || nextStatus === "EN_ATENCION" ? new Date() : existing.acknowledgedAt,
          acknowledgedBy: isResolved || nextStatus === "EN_ATENCION" ? user.name : existing.acknowledgedBy,
        },
      });

      const remainingActive = await prisma.fallAlert.count({
        where: { nodeId: existing.nodeId, status: "ACTIVA" },
      });

      await prisma.edgeNode.update({
        where: { id: existing.nodeId },
        data: { status: remainingActive > 0 ? "EMERGENCIA" : "MONITOREANDO" },
      });

      await prisma.eventLog.create({
        data: {
          nodeId: existing.nodeId,
          deviceId: existing.deviceId,
          category: nextStatus === "CANCELADA" ? "ALARMA_CANCELADA" : "ALERTA_ATENDIDA",
          level: nextStatus === "ATENDIDA" ? "SUCCESS" : "INFO",
          message: `Alerta ${existing.id.slice(-6)} actualizada a ${updated.status} por ${user.name}.`,
          metadataJson: JSON.stringify({
            alert_id: existing.id,
            previous_status: existing.status,
            new_status: updated.status,
            notes: notes ?? null,
          }),
        },
      });

      return NextResponse.json({ alert: updated });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        console.error("PATCH /api/alerts/[id] error:", err);
        return NextResponse.json({ error: "No se pudo actualizar la alerta." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const existing = store.alerts.find((a) => a.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Alerta no encontrada." }, { status: 404 });
  }

  const prevStatus = existing.status;
  const nowIso = new Date().toISOString();
  existing.status = nextStatus ?? existing.status;
  if (typeof body.notes === "string") existing.notes = body.notes.trim();
  if (existing.status === "ATENDIDA" || existing.status === "CANCELADA" || existing.status === "EN_ATENCION") {
    existing.acknowledgedAt = nowIso;
    existing.acknowledgedBy = user.name;
  }

  const remainingActive = store.alerts.filter((a) => a.nodeId === existing.nodeId && a.status === "ACTIVA").length;
  const node = store.nodes.find((n) => n.id === existing.nodeId);
  if (node) {
    node.status = remainingActive > 0 ? "EMERGENCIA" : "MONITOREANDO";
    node.updatedAt = nowIso;
  }

  store.logs.unshift({
    id: newLocalId("log"),
    nodeId: existing.nodeId,
    deviceId: existing.deviceId,
    category: nextStatus === "CANCELADA" ? "ALARMA_CANCELADA" : "ALERTA_ATENDIDA",
    level: nextStatus === "ATENDIDA" ? "SUCCESS" : "INFO",
    message: `Alerta ${existing.id.slice(-6)} actualizada a ${existing.status} por ${user.name}.`,
    metadataJson: JSON.stringify({
      alert_id: existing.id,
      previous_status: prevStatus,
      new_status: existing.status,
      notes: existing.notes ?? null,
    }),
    createdAt: nowIso,
  });

  saveLocalStore();
  return NextResponse.json({ alert: existing, storage: "local-fallback" });
}
