import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import {
  getLocalStore,
  isDbConnectionError,
  markDbTemporarilyUnavailable,
  shouldSkipDbTemporarily,
} from "@/lib/iot/local-store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ error: "Email y contraseña son requeridos." }, { status: 400 });
  }

  if (!shouldSkipDbTemporarily()) {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;

      if (!user || !valid) {
        return NextResponse.json({ error: "Email o contraseña incorrectos." }, { status: 401 });
      }

      await createSession(user.id);
      return NextResponse.json({
        user: { id: user.id, name: user.name, email: user.email },
      });
    } catch (err) {
      if (!isDbConnectionError(err)) {
        return NextResponse.json({ error: "Error interno al autenticar." }, { status: 500 });
      }
      markDbTemporarilyUnavailable();
    }
  }

  const store = getLocalStore();
  const user = store.users.find((u) => u.email === email && u.passwordPlain === password);
  if (!user) {
    return NextResponse.json({ error: "Email o contraseña incorrectos." }, { status: 401 });
  }

  await createSession(user.id);
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email },
    storage: "local-fallback",
  });
}
