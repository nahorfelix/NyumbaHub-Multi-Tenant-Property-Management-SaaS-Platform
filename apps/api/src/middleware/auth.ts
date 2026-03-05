import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/auth.js";
import type { Role } from "../types.js";

export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Authentication required." });
    return;
  }

  try {
    const token = header.replace("Bearer ", "");
    const user = verifyAccessToken(token);
    if (user.suspended) {
      res.status(403).json({ message: "User account is suspended." });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token." });
  }
};

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required." });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: "Insufficient permissions." });
      return;
    }
    next();
  };
