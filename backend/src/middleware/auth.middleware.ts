import { type NextFunction, type Request, type Response } from "express";
import { sessionCookieName } from "../config/auth";
import { verifyAccessToken } from "../services/auth.service";
import { AppError } from "../utils/app-error";

export function requireAuth(request: Request, _response: Response, next: NextFunction): void {
  try {
    const token = request.cookies?.[sessionCookieName];
    if (!token) throw new AppError(401, "Authentication is required.");
    const payload = verifyAccessToken(token);
    request.user = { id: payload.sub as string };
    next();
  } catch {
    next(new AppError(401, "Your session is invalid or has expired."));
  }
}
