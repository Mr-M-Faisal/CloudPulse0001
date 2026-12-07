import { type Request, type Response, type NextFunction } from "express";
import { sessionCookieName, sessionCookieOptions } from "../config/auth";
import { User } from "../models/user.model";
import { createAccessToken, hashPassword, verifyPassword } from "../services/auth.service";
import { AppError } from "../utils/app-error";
import { loginSchema, registerSchema } from "../validators/auth.validator";

function userResponse(user: { _id: { toString(): string }; name: string; email: string }) {
  return { id: user._id.toString(), name: user.name, email: user.email };
}

function setSession(response: Response, userId: string): void {
  response.cookie(sessionCookieName, createAccessToken(userId), { ...sessionCookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export async function register(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const data = registerSchema.parse(request.body);
    const email = data.email.toLowerCase();
    const existingUser = await User.exists({ email });
    if (existingUser) throw new AppError(409, "An account with that email already exists.");

    const user = await User.create({ name: data.name, email, passwordHash: await hashPassword(data.password) });
    setSession(response, user._id.toString());
    response.status(201).json({ user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function login(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const data = loginSchema.parse(request.body);
    const user = await User.findOne({ email: data.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
      throw new AppError(401, "Email or password is incorrect.");
    }
    setSession(response, user._id.toString());
    response.status(200).json({ user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export function logout(_request: Request, response: Response): void {
  response.clearCookie(sessionCookieName, sessionCookieOptions());
  response.status(204).send();
}

export async function me(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(request.user?.id);
    if (!user) throw new AppError(401, "Your session is no longer valid.");
    response.status(200).json({ user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}
