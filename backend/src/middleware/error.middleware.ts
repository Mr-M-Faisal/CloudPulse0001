import { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error";

export function notFoundHandler(request: Request, _response: Response, next: NextFunction): void {
  next(new AppError(404, `Route ${request.method} ${request.originalUrl} was not found.`));
}

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    response.status(400).json({ message: "Validation failed.", issues: error.flatten().fieldErrors });
    return;
  }
  if (error instanceof AppError) {
    response.status(error.statusCode).json({ message: error.message });
    return;
  }
  if (typeof error === "object" && error && "code" in error && error.code === 11000) {
    response.status(409).json({ message: "An account with that email already exists." });
    return;
  }
  console.error(error);
  response.status(500).json({ message: "An unexpected server error occurred." });
}
