
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

import { User } from "../models/User";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

interface AuthTokenPayload extends JwtPayload {
  id: string;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.lifeline_token;

    const authorization = req.headers.authorization;
    const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

    const token =
      typeof cookieToken === "string" && cookieToken.trim()
        ? cookieToken.trim()
        : bearerToken?.trim();

    if (!token) {
      throw new AppError(401, "Please log in to continue.");
    }

    const decoded = jwt.verify(token, env.jwtSecret);

    if (
      typeof decoded === "string" ||
      typeof decoded.id !== "string" ||
      !decoded.id
    ) {
      throw new AppError(401, "Invalid or expired session.");
    }

    const payload = decoded as AuthTokenPayload;

    const user = await User.findById(payload.id);

    if (!user) {
      throw new AppError(401, "Account not found.");
    }

    if (user.status === "blocked") {
      throw new AppError(
        403,
        "Your account is blocked. Contact an administrator."
      );
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError
    ) {
      next(new AppError(401, "Invalid or expired session."));
      return;
    }

    next(error);
  }
}

export function allowRoles(
  ...roles: Array<"donor" | "volunteer" | "admin">
) {
  return (
    req: Request,
    _res: Response,
    next: NextFunction
  ): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          "You do not have permission to perform this action."
        )
      );
      return;
    }

    next();
  };
}
