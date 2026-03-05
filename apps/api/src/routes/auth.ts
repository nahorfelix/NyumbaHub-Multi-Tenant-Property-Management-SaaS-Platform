import { Router } from "express";
import { db } from "../db.js";
import { parseOr400 } from "../utils/http.js";
import { registerSchema } from "../utils/validation.js";
import { hashPassword, signAccessToken, verifyPassword } from "../utils/auth.js";

export const authRouter = Router();

authRouter.post("/register/landlord", async (req, res) => {
  const payload = parseOr400(registerSchema, req.body, res);
  if (!payload) return;

  const passwordHash = await hashPassword(payload.password);
  const result = await db.query(
    `
      INSERT INTO users(role, name, email, password_hash, landlord_id)
      VALUES ('landlord', $1, $2, $3, NULL)
      RETURNING id, role, landlord_id, suspended
    `,
    [payload.name, payload.email, passwordHash]
  );

  const user = result.rows[0];
  await db.query(
    `INSERT INTO landlord_profiles(landlord_id) VALUES($1)`,
    [user.id]
  );

  const token = signAccessToken({
    id: user.id,
    role: user.role,
    landlordId: null,
    suspended: user.suspended
  });
  res.status(201).json({ token, user });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ message: "Email and password are required." });
    return;
  }

  const result = await db.query(
    `SELECT id, role, landlord_id, suspended, password_hash FROM users WHERE email = $1`,
    [email]
  );
  if (!result.rowCount) {
    res.status(401).json({ message: "Invalid credentials." });
    return;
  }

  const user = result.rows[0];
  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    res.status(401).json({ message: "Invalid credentials." });
    return;
  }

  const token = signAccessToken({
    id: user.id,
    role: user.role,
    landlordId: user.landlord_id,
    suspended: user.suspended
  });

  res.json({
    token,
    user: {
      id: user.id,
      role: user.role,
      landlordId: user.landlord_id,
      suspended: user.suspended
    }
  });
});
