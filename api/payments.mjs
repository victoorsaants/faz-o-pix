import { runRedisCommand } from "./_lib/redis.mjs";
import { hasSession } from "./_lib/session.mjs";

const PAYMENTS_KEY = "faz-o-pix:payments";
const MONTHS = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07"];
const INITIAL_PAYMENTS = { "2026-12": "" };

async function readPayments() {
  const stored = await runRedisCommand("GET", PAYMENTS_KEY);
  return stored ? JSON.parse(stored) : { ...INITIAL_PAYMENTS };
}

function isValidUpdate(update) {
  return MONTHS.includes(update?.month)
    && typeof update.paid === "boolean"
    && (!update.paid || /^(\d{4}-\d{2}-\d{2})?$/.test(update.paidOn));
}

function respondWithPayments(payments, canEdit) {
  return Response.json(
    { months: MONTHS, payments, canEdit },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request) {
  return respondWithPayments(await readPayments(), hasSession(request));
}

export async function PUT(request) {
  if (!hasSession(request)) {
    return Response.json({ error: "Entre com a senha para marcar." }, { status: 401 });
  }

  const update = await request.json().catch(() => null);
  if (!isValidUpdate(update)) {
    return Response.json({ error: "Mês ou data inválidos." }, { status: 400 });
  }

  const payments = await readPayments();
  if (update.paid) payments[update.month] = update.paidOn;
  else delete payments[update.month];

  await runRedisCommand("SET", PAYMENTS_KEY, JSON.stringify(payments));
  return respondWithPayments(payments, true);
}
