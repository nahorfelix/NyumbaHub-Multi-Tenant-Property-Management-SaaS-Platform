import { Router } from "express";
import { db } from "../db.js";
import { runRentReminderCycle } from "../services/reminders.js";

export const adminRouter = Router();

adminRouter.get("/users", async (_req, res) => {
  const result = await db.query(
    `
      SELECT id, role, landlord_id, name, email, suspended, created_at
      FROM users
      ORDER BY created_at DESC
    `
  );
  res.json(result.rows);
});

adminRouter.patch("/users/:id/suspend", async (req, res) => {
  const result = await db.query(
    `UPDATE users SET suspended = TRUE WHERE id = $1 RETURNING id, suspended`,
    [req.params.id]
  );
  if (!result.rowCount) {
    res.status(404).json({ message: "User not found." });
    return;
  }
  await db.query(
    `INSERT INTO audit_logs(actor_id, action, metadata) VALUES($1, 'suspend_user', $2)`,
    [req.user!.id, JSON.stringify({ userId: req.params.id })]
  );
  res.json(result.rows[0]);
});

adminRouter.patch("/users/:id/reactivate", async (req, res) => {
  const result = await db.query(
    `UPDATE users SET suspended = FALSE WHERE id = $1 RETURNING id, suspended`,
    [req.params.id]
  );
  if (!result.rowCount) {
    res.status(404).json({ message: "User not found." });
    return;
  }
  await db.query(
    `INSERT INTO audit_logs(actor_id, action, metadata) VALUES($1, 'reactivate_user', $2)`,
    [req.user!.id, JSON.stringify({ userId: req.params.id })]
  );
  res.json(result.rows[0]);
});

adminRouter.post("/users/:id/reset-password", async (req, res) => {
  // In production this should generate a reset token and send email.
  await db.query(
    `INSERT INTO audit_logs(actor_id, action, metadata) VALUES($1, 'reset_password_requested', $2)`,
    [req.user!.id, JSON.stringify({ userId: req.params.id })]
  );
  res.json({ message: "Reset workflow recorded in audit logs." });
});

adminRouter.get("/usage", async (_req, res) => {
  const [users, landlords, tenants, properties, payments] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total FROM users`),
    db.query(`SELECT COUNT(*)::int AS total FROM users WHERE role = 'landlord'`),
    db.query(`SELECT COUNT(*)::int AS total FROM users WHERE role = 'tenant'`),
    db.query(`SELECT COUNT(*)::int AS total FROM properties`),
    db.query(`SELECT COUNT(*)::int AS total FROM payments`)
  ]);

  res.json({
    users: users.rows[0].total,
    landlords: landlords.rows[0].total,
    tenants: tenants.rows[0].total,
    properties: properties.rows[0].total,
    payments: payments.rows[0].total
  });
});

adminRouter.get("/logs", async (_req, res) => {
  const result = await db.query(
    `
      SELECT l.*, u.name AS actor_name
      FROM audit_logs l
      LEFT JOIN users u ON u.id = l.actor_id
      ORDER BY l.created_at DESC
      LIMIT 500
    `
  );
  res.json(result.rows);
});

adminRouter.post("/reminders/run", async (req, res) => {
  const result = await runRentReminderCycle("manual");
  await db.query(
    `INSERT INTO audit_logs(actor_id, action, metadata) VALUES($1, 'manual_reminder_run', $2)`,
    [req.user!.id, JSON.stringify(result)]
  );
  res.json({ message: "Reminder cycle completed.", ...result });
});
