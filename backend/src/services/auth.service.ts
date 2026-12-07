import bcrypt from "bcryptjs";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { getJwtSecret } from "../config/auth";

const passwordRounds = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, passwordRounds);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function createAccessToken(userId: string): string {
  const expiresIn = process.env.JWT_EXPIRES_IN ?? "7d";
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn } as SignOptions);
}

export function verifyAccessToken(token: string): JwtPayload {
  const payload = jwt.verify(token, getJwtSecret());
  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Invalid access token payload.");
  }
  return payload;
}
