import { NextResponse } from "next/server";
import { getSessionUser, SESSION_COOKIE_NAME } from "@/lib/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    const res = NextResponse.json({ error: "No autenticado." }, { status: 401 });
    // Limpia la cookie obsoleta para evitar bucles de redirección con middleware.ts
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email },
  });
}
