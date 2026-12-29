import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  newLocalId,
  saveLocalStore,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "tt_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

export async function createSession(userId: string) {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  let token: string;

  if (!shouldSkipDbTemporarily()) {
    try {
      const session = await prisma.session.create({
        data: { userId, expiresAt },
      });
      token = session.token;
    } catch (err) {
      if (!isDbConnectionError(err)) throw err;
      markDbTemporarilyUnavailable();
      const store = getLocalStore();
      token = newLocalId("sess");
      store.sessions.push({ token, userId, expiresAt: expiresAt.toISOString() });
      saveLocalStore();
    }
  } else {
    const store = getLocalStore();
    token = newLocalId("sess");
    store.sessions.push({ token, userId, expiresAt: expiresAt.toISOString() });
    saveLocalStore();
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { token, userId, expiresAt };
}

export async function getSessionUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  if (!shouldSkipDbTemporarily()) {
    try {
      const session = await prisma.session.findUnique({
        where: { token },
        include: { user: true },
      });

      if (!session || session.expiresAt < new Date()) return null;
      return session.user;
    } catch (err) {
      if (!isDbConnectionError(err)) throw err;
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const session = store.sessions.find((s) => s.token === token);
  if (!session || new Date(session.expiresAt) < new Date()) return null;
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    if (!shouldSkipDbTemporarily()) {
      await prisma.session.delete({ where: { token } }).catch(() => {});
    }
    const store = getLocalStore();
    store.sessions = store.sessions.filter((s) => s.token !== token);
    saveLocalStore();
  }
  jar.delete(SESSION_COOKIE_NAME);
}
