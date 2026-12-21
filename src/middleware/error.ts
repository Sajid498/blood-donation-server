
import type { Request, Response, NextFunction } from "express";

import { AppError } from "../utils/errors";

type ErrorWithProperties = {
  name?: string;
  message?: string;
  code?: number;
  statusCode?: number;
};

function isErrorWithProperties(error: unknown): error is ErrorWithProperties {
  return typeof error === "object" && error !== null;
}

export function notFound(
  _req: Request,
  _res: Response,
  next: NextFunction
): void {
  next(new AppError(404, "Route not found."));
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const details: ErrorWithProperties = isErrorWithProperties(error)
    ? error
    : {};

  let status = 500;
  let message = "Internal server error.";

  if (error instanceof AppError) {
    status = error.statusCode;
    message = error.message;
  } else if (details.code === 11000) {
    status = 409;
    message = "A record with this information already exists.";
  } else if (details.name === "ValidationError") {
    status = 400;
    message = "Please provide valid information.";
  } else if (details.name === "CastError") {
    status = 400;
    message = "Invalid resource identifier.";
  }

  if (status >= 500) {
    console.error("Server error:", error);
  }

  res.status(status).json({ message });
}
