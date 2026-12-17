import { runRedisCommand } from "./_lib/redis.mjs";
import { createExpiredCookie, createSessionCookie, isCorrectPassword } from "./_lib/session.mjs";

const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_SECONDS = 15 * 60;

async function countAttempt(key) {
  const attempts = await runRedisCommand("INCR", key);
  if (attempts === 1) await runRedisCommand("EXPIRE", key, ATTEMPT_WINDOW_SECONDS);
  return attempts;
}

export async function POST(request) {
  const attemptsKey = `faz-o-pix:attempts:${request.headers.get("x-real-ip") ?? "unknown"}`;
  if (await countAttempt(attemptsKey) > MAX_ATTEMPTS) {
    return Response.json({ error: "Muitas tentativas. Espere 15 minutos." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!isCorrectPassword(body?.password)) {
    return Response.json({ error: "Senha incorreta." }, { status: 401 });
  }

  await runRedisCommand("DEL", attemptsKey);
  return new Response(null, { status: 204, headers: { "Set-Cookie": createSessionCookie() } });
}

export function DELETE() {
  return new Response(null, { status: 204, headers: { "Set-Cookie": createExpiredCookie() } });
}
