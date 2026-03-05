import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import type { AuthUser } from "../types.js";

export const hashPassword = async (password: string): Promise<string> =>
  bcrypt.hash(password, 10);

export const verifyPassword = async (
  password: string,
  passwordHash: string
): Promise<boolean> => bcrypt.compare(password, passwordHash);

export const signAccessToken = (user: AuthUser): string =>
  jwt.sign(user, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"]
  });

export const verifyAccessToken = (token: string): AuthUser =>
  jwt.verify(token, config.jwtSecret) as AuthUser;
