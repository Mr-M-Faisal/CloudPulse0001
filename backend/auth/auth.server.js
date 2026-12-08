import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { authClientAddress } from "../lib/client-ip.js";
import { sendMail, smtpConfigured } from "../notifications/mail.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
const clientAddressHeader = "x-cloudpulse-client-address";
async function createAuth(secret, baseURL) {
  const database = await getMongoDatabase();
  const limits = database.collection("rateLimit");
  await Promise.all([
    database
      .collection("user")
      .createIndex({ email: 1 }, { name: "user_email_uidx", unique: true }),
    limits.createIndex({ key: 1 }, { unique: true }),
    limits.createIndex({ lastRequest: 1 }),
  ]);
  return betterAuth({
    appName: "CloudPulse",
    secret,
    baseURL,
    database: mongodbAdapter(database),
    advanced: { ipAddress: { ipAddressHeaders: [clientAddressHeader] } },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 10,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 5 },
        "/send-verification-email": { window: 60, max: 3 },
      },
    },
    emailAndPassword: { enabled: true },
    ...(smtpConfigured()
      ? {
          emailVerification: {
            async sendVerificationEmail({ user, url }) {
              await sendMail({
                to: user.email,
                subject: "Verify your CloudPulse email",
                text: "Verify your email: " + url,
              });
            },
          },
        }
      : {}),
  });
}
let auth;
export async function getAuth() {
  const secret = process.env["BETTER_AUTH_SECRET"]?.trim();
  const baseURL = process.env["BETTER_AUTH_URL"]?.trim();
  if (!secret || secret.length < 32 || !baseURL || !process.env["MONGODB_URI"]?.trim()) {
    throw Response.json(
      { message: "CloudPulse authentication is not configured." },
      { status: 503 },
    );
  }
  const pending = (auth ??= createAuth(secret, baseURL));
  try {
    return await pending;
  } catch (error) {
    if (auth === pending) auth = undefined;
    throw error;
  }
}
export async function handleAuthHttp(request, peerAddress) {
  const headers = new Headers(request.headers);
  headers.delete(clientAddressHeader);
  const clientAddress = authClientAddress(peerAddress, headers.get("X-Forwarded-For"));
  if (clientAddress) headers.set(clientAddressHeader, clientAddress);
  // Copy the Node adapter request into a standard Fetch Request for Better Auth.
  const init = {
    method: request.method,
    headers,
    body: request.body,
    duplex: "half",
  };
  return (await getAuth()).handler(new Request(request.url, init));
}
