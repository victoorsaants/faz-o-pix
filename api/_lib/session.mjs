import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "faz-o-pix-session";
const SESSION_SECONDS = 60 * 60 * 24 * 300;

function sign(password) {
  return createHmac("sha256", password).update(COOKIE_NAME).digest("hex");
}

function isExpectedToken(token) {
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedPassword) throw new Error("ADMIN_PASSWORD não configurada na Vercel.");

  const expected = Buffer.from(sign(expectedPassword));
  const received = Buffer.from(token);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

function buildCookie(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Max-Age=${maxAge}; Path=/api; HttpOnly; Secure; SameSite=Strict`;
}

export function isCorrectPassword(password) {
  return typeof password === "string" && isExpectedToken(sign(password));
}

export function hasSession(request) {
  const cookies = (request.headers.get("cookie") ?? "").split("; ");
  const session = cookies.find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
  return session !== undefined && isExpectedToken(session.slice(COOKIE_NAME.length + 1));
}

export function createSessionCookie() {
  return buildCookie(sign(process.env.ADMIN_PASSWORD), SESSION_SECONDS);
}

export function createExpiredCookie() {
  return buildCookie("", 0);
}
