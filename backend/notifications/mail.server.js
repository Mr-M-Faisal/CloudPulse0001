import nodemailer from "nodemailer";
function settings() {
  const host = process.env["SMTP_HOST"]?.trim();
  const from = process.env["SMTP_FROM"]?.trim();
  const port = Number(process.env["SMTP_PORT"] || 587);
  const user = process.env["SMTP_USER"]?.trim();
  const pass = process.env["SMTP_PASSWORD"];
  if (
    !host ||
    !from ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    Boolean(user) !== Boolean(pass)
  ) {
    return null;
  }
  return { host, from, port, auth: user && pass ? { user, pass } : undefined };
}
export function smtpConfigured() {
  return settings() !== null;
}
function mailTransport() {
  const config = settings();
  if (!config) throw new Error("SMTP is not configured.");
  const secure = config.port === 465;
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure,
    requireTLS: !secure,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 15_000,
    ...(config.auth ? { auth: config.auth } : {}),
  });
  return { transport, from: config.from };
}
export async function verifyMailTransport() {
  const { transport } = mailTransport();
  await transport.verify();
}
export async function sendMail(message) {
  const { transport, from } = mailTransport();
  await transport.sendMail({ from, ...message });
}
