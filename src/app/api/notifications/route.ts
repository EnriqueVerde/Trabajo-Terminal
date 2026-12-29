import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeNtfyTopic, sendNtfyPush } from "@/lib/iot/notify";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  newLocalId,
  saveLocalStore,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

export async function GET() {
  if (!shouldSkipDbTemporarily()) {
    try {
      const targets = await prisma.notificationTarget.findMany({
        orderBy: { priorityOrder: "asc" },
      });
      return NextResponse.json({
        targets,
        serverUrl: process.env.NTFY_SERVER_URL || "https://ntfy.sh",
      });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        return NextResponse.json({ error: "Error al consultar destinatarios." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  return NextResponse.json({
    targets: store.notificationTargets.slice().sort((a, b) => a.priorityOrder - b.priorityOrder),
    serverUrl: process.env.NTFY_SERVER_URL || "https://ntfy.sh",
    storage: "local-fallback",
  });
}

/**
 * Actualiza o crea un destinatario móvil (ntfy), o dispara una prueba real al celular si `action === "test"`.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  // Envío directo de prueba al celular
  if (body.action === "test") {
    const topic = sanitizeNtfyTopic(typeof body.ntfyTopic === "string" ? body.ntfyTopic : "");
    if (!topic) {
      return NextResponse.json(
        { error: "Ingresa un nombre de canal ntfy válido (letras, números, guiones)." },
        { status: 400 }
      );
    }

    const result = await sendNtfyPush({
      topic,
      title: "Prueba de Alerta - TT 2027-A165 (IPN ESCOM)",
      message: [
        "Conexion exitosa con el servidor de monitoreo geriátrico Edge IoT.",
        `Canal ntfy: ${topic}`,
        `Hora: ${new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "medium" }).format(new Date())}`,
        "Politica RNF-04 activa: solo se enviaran eventos confirmados, nunca senales crudas.",
      ].join("\n"),
      priority: "5",
      tags: "rotating_light,white_check_mark",
    });

    const logMsg = result.ok
      ? `Prueba real de alerta móvil enviada por ntfy al canal «${topic}» (HTTP ${result.statusCode}).`
      : `Fallo al enviar prueba móvil ntfy al canal «${topic}»: ${result.error ?? "error desconocido"}.`;

    if (!shouldSkipDbTemporarily()) {
      await prisma.eventLog
        .create({
          data: {
            deviceId: "WEB-SERVER",
            category: "ALERTA_ENVIADA",
            level: result.ok ? "SUCCESS" : "WARNING",
            message: logMsg,
            metadataJson: JSON.stringify({ channel: "NTFY", topic, ok: result.ok }),
          },
        })
        .catch(() => {});
    } else {
      const store = getLocalStore();
      store.logs.unshift({
        id: newLocalId("log"),
        nodeId: null,
        deviceId: "WEB-SERVER",
        category: "ALERTA_ENVIADA",
        level: result.ok ? "SUCCESS" : "WARNING",
        message: logMsg,
        metadataJson: JSON.stringify({ channel: "NTFY", topic, ok: result.ok }),
        createdAt: new Date().toISOString(),
      });
      saveLocalStore();
    }

    if (!result.ok) {
      return NextResponse.json(
        { error: `No se pudo entregar la notificación a ntfy.sh: ${result.error}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, topic, statusCode: result.statusCode });
  }

  // Crear o actualizar destinatario móvil
  const id = typeof body.id === "string" && body.id.trim() ? body.id.trim() : null;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const role = typeof body.role === "string" ? body.role.trim().toUpperCase() : "CUIDADOR";
  const ntfyTopic = sanitizeNtfyTopic(typeof body.ntfyTopic === "string" ? body.ntfyTopic : "");
  const enabled = typeof body.enabled === "boolean" ? body.enabled : true;
  const priorityOrder =
    typeof body.priorityOrder === "number" && Number.isFinite(body.priorityOrder)
      ? Math.max(1, Math.floor(body.priorityOrder))
      : 1;

  if (!shouldSkipDbTemporarily()) {
    try {
      const target = id
        ? await prisma.notificationTarget.update({
            where: { id },
            data: {
              ...(name ? { name } : {}),
              role,
              ntfyTopic,
              enabled,
              priorityOrder,
            },
          })
        : await prisma.notificationTarget.create({
            data: {
              name: name || "Nuevo contacto",
              role,
              ntfyTopic,
              enabled,
              priorityOrder,
            },
          });
      return NextResponse.json({ target });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        return NextResponse.json({ error: "No se pudo guardar el contacto móvil." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const nowIso = new Date().toISOString();
  if (id) {
    const existing = store.notificationTargets.find((t) => t.id === id);
    if (!existing) {
      return NextResponse.json({ error: "Contacto no encontrado." }, { status: 404 });
    }
    if (name) existing.name = name;
    existing.role = role;
    existing.ntfyTopic = ntfyTopic;
    existing.enabled = enabled;
    existing.priorityOrder = priorityOrder;
    existing.updatedAt = nowIso;
    saveLocalStore();
    return NextResponse.json({ target: existing, storage: "local-fallback" });
  }

  const created = {
    id: newLocalId("target"),
    name: name || "Nuevo contacto",
    role,
    priorityOrder,
    channel: "NTFY",
    ntfyTopic,
    enabled,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.notificationTargets.push(created);
  saveLocalStore();
  return NextResponse.json({ target: created, storage: "local-fallback" }, { status: 201 });
}
