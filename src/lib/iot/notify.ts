/**
 * Despachador de notificaciones push reales al celular vía ntfy (https://ntfy.sh).
 * Cumple estrictamente RNF-04: solo transmite identificador anonimizado, dispositivo,
 * tipo de evento, severidad, hora y canal/NVS — nunca señales crudas de acelerómetro/giroscopio.
 */

export type MobileTarget = {
  id: string;
  name: string;
  role: string;
  priorityOrder: number;
  channel: string;
  ntfyTopic: string;
  enabled: boolean;
};

export type AlertNotificationPayload = {
  alertId: string;
  deviceId: string;
  userIdentifier: string;
  eventType: string;
  severity: string;
  channel: string;
  retryCount: number;
  occurredAt: string;
};

export type MobileDeliveryResult = {
  targetId: string;
  targetName: string;
  role: string;
  topic: string;
  ok: boolean;
  statusCode: number;
  error?: string;
};

const NTFY_BASE_URL = (process.env.NTFY_SERVER_URL || "https://ntfy.sh").replace(/\/+$/, "");

export function sanitizeNtfyTopic(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/[^/]+\//i, "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
}

function severityToNtfyPriority(severity: string): string {
  switch (severity.toUpperCase()) {
    case "CRITICA":
      return "5"; // urgent / max alarm
    case "ALTA":
      return "4"; // high
    case "MEDIA":
      return "3"; // default
    default:
      return "2";
  }
}

export async function sendNtfyPush(params: {
  topic: string;
  title: string;
  message: string;
  priority?: string;
  tags?: string;
}): Promise<{ ok: boolean; statusCode: number; error?: string }> {
  const cleanTopic = sanitizeNtfyTopic(params.topic);
  if (!cleanTopic) {
    return { ok: false, statusCode: 400, error: "Tema ntfy vacío o inválido." };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${NTFY_BASE_URL}/${encodeURIComponent(cleanTopic)}`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        Title: params.title,
        Priority: params.priority ?? "5",
        Tags: params.tags ?? "rotating_light,warning",
      },
      body: params.message,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        ok: false,
        statusCode: res.status,
        error: text || `HTTP ${res.status}`,
      };
    }

    return { ok: true, statusCode: res.status };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      error: err instanceof Error ? err.message : "Error de red al conectar con ntfy.sh",
    };
  }
}

export async function dispatchMobileAlert(
  payload: AlertNotificationPayload,
  targets: MobileTarget[]
): Promise<MobileDeliveryResult[]> {
  const activeTargets = targets
    .filter((t) => t.enabled && sanitizeNtfyTopic(t.ntfyTopic).length > 0)
    .sort((a, b) => a.priorityOrder - b.priorityOrder);

  // Soporte opcional para NTFY_TOPIC global en .env si no está ya en la lista
  const envTopic = sanitizeNtfyTopic(process.env.NTFY_TOPIC || "");
  if (envTopic && !activeTargets.some((t) => sanitizeNtfyTopic(t.ntfyTopic) === envTopic)) {
    activeTargets.push({
      id: "env-ntfy",
      name: "Canal principal (.env)",
      role: "RESPONSABLE",
      priorityOrder: 0,
      channel: "NTFY",
      ntfyTopic: envTopic,
      enabled: true,
    });
  }

  if (activeTargets.length === 0) return [];

  const formattedTime = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(payload.occurredAt));

  const title =
    payload.eventType === "REINTENTO_NVS"
      ? `CAIDA CONFIRMADA (Reenvio NVS) - ${payload.userIdentifier}`
      : `CAIDA CONFIRMADA - ${payload.userIdentifier}`;

  const messageLines = [
    `Evento: ${payload.eventType === "REINTENTO_NVS" ? "Caida confirmada (reenviada desde Flash NVS)" : "Caida confirmada por nodo Edge"}`,
    `Usuario ID: ${payload.userIdentifier}`,
    `Dispositivo: ${payload.deviceId}`,
    `Severidad: ${payload.severity}`,
    `Hora del impacto: ${formattedTime}`,
    `Canal: ${payload.channel}${payload.retryCount > 0 ? ` (${payload.retryCount} reintentos NVS)` : ""}`,
    `Privacidad RNF-04: Verificada (0% senal cruda).`,
    `Aviso RN-02: Alerta de asistencia temprana; no sustituye atencion medica.`,
  ];

  const priority = severityToNtfyPriority(payload.severity);
  const message = messageLines.join("\n");

  const results = await Promise.all(
    activeTargets.map(async (target): Promise<MobileDeliveryResult> => {
      const cleanTopic = sanitizeNtfyTopic(target.ntfyTopic);
      const res = await sendNtfyPush({
        topic: cleanTopic,
        title,
        message,
        priority,
        tags: payload.severity === "CRITICA" ? "rotating_light,sos" : "warning,bell",
      });
      return {
        targetId: target.id,
        targetName: target.name,
        role: target.role,
        topic: cleanTopic,
        ok: res.ok,
        statusCode: res.statusCode,
        error: res.error,
      };
    })
  );

  return results;
}
