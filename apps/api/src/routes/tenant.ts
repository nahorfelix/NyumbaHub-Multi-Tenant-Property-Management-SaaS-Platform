import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { parseOr400 } from "../utils/http.js";
import { messageSchema } from "../utils/validation.js";

export const tenantRouter = Router();

const complaintSchema = z.object({
  propertyId: z.string().uuid(),
  subject: z.string().min(2),
  description: z.string().min(10)
});

const noticeSchema = z.object({
  propertyId: z.string().uuid(),
  moveOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().optional()
});

tenantRouter.get("/dashboard", async (req, res) => {
  const [lease, payments] = await Promise.all([
    db.query(
      `
        SELECT l.*, p.title AS property_title, p.location, p.property_type
        FROM leases l
        JOIN properties p ON p.id = l.property_id
        WHERE l.tenant_id = $1
        ORDER BY l.created_at DESC
        LIMIT 1
      `,
      [req.user!.id]
    ),
    db.query(
      `SELECT * FROM payments WHERE tenant_id = $1 ORDER BY payment_month DESC`,
      [req.user!.id]
    )
  ]);
  res.json({
    activeLease: lease.rows[0] ?? null,
    payments: payments.rows
  });
});

tenantRouter.get("/lease", async (req, res) => {
  const result = await db.query(
    `
      SELECT l.*, p.title, p.location, p.description, lp.payment_details
      FROM leases l
      JOIN properties p ON p.id = l.property_id
      LEFT JOIN landlord_profiles lp ON lp.landlord_id = l.landlord_id
      WHERE l.tenant_id = $1
      ORDER BY l.created_at DESC
      LIMIT 1
    `,
    [req.user!.id]
  );
  res.json(result.rows[0] ?? null);
});

tenantRouter.get("/payments", async (req, res) => {
  const result = await db.query(
    `SELECT * FROM payments WHERE tenant_id = $1 ORDER BY payment_month DESC`,
    [req.user!.id]
  );
  res.json(result.rows);
});

tenantRouter.patch("/payments/:paymentId/proof", async (req, res) => {
  const schema = z.object({ proofUrl: z.string().url() });
  const payload = parseOr400(schema, req.body, res);
  if (!payload) return;

  const result = await db.query(
    `
      UPDATE payments
      SET proof_url = $1, status = CASE WHEN status='overdue' THEN 'pending' ELSE status END
      WHERE id = $2 AND tenant_id = $3
      RETURNING *
    `,
    [payload.proofUrl, req.params.paymentId, req.user!.id]
  );
  if (!result.rowCount) {
    res.status(404).json({ message: "Payment record not found." });
    return;
  }
  res.json(result.rows[0]);
});

tenantRouter.post("/complaints", async (req, res) => {
  const payload = parseOr400(complaintSchema, req.body, res);
  if (!payload) return;

  const property = await db.query(
    `SELECT landlord_id FROM properties WHERE id = $1`,
    [payload.propertyId]
  );
  if (!property.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }

  const landlordId = property.rows[0].landlord_id;
  if (landlordId !== req.user!.landlordId) {
    res.status(403).json({ message: "Cannot create complaint for this property." });
    return;
  }

  const result = await db.query(
    `
      INSERT INTO complaints(landlord_id, tenant_id, property_id, subject, description)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `,
    [landlordId, req.user!.id, payload.propertyId, payload.subject, payload.description]
  );
  res.status(201).json(result.rows[0]);
});

tenantRouter.get("/complaints", async (req, res) => {
  const result = await db.query(
    `
      SELECT c.*, p.title AS property_title
      FROM complaints c
      JOIN properties p ON p.id = c.property_id
      WHERE c.tenant_id = $1
      ORDER BY c.created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

tenantRouter.post("/move-out-notices", async (req, res) => {
  const payload = parseOr400(noticeSchema, req.body, res);
  if (!payload) return;

  const property = await db.query(
    `SELECT landlord_id FROM properties WHERE id = $1`,
    [payload.propertyId]
  );
  if (!property.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }

  const landlordId = property.rows[0].landlord_id;
  if (landlordId !== req.user!.landlordId) {
    res.status(403).json({ message: "Cannot create move-out notice for this property." });
    return;
  }

  const result = await db.query(
    `
      INSERT INTO move_out_notices(landlord_id, tenant_id, property_id, move_out_date, reason)
      VALUES($1, $2, $3, $4, $5)
      RETURNING *
    `,
    [landlordId, req.user!.id, payload.propertyId, payload.moveOutDate, payload.reason ?? null]
  );
  res.status(201).json(result.rows[0]);
});

tenantRouter.get("/messages", async (req, res) => {
  const result = await db.query(
    `
      SELECT m.*, s.name AS sender_name, r.name AS recipient_name
      FROM messages m
      JOIN users s ON s.id = m.sender_id
      JOIN users r ON r.id = m.recipient_id
      WHERE (m.sender_id = $1 OR m.recipient_id = $1) AND m.landlord_id = $2
      ORDER BY m.created_at DESC
      LIMIT 200
    `,
    [req.user!.id, req.user!.landlordId]
  );
  res.json(result.rows);
});

tenantRouter.post("/messages", async (req, res) => {
  const payload = parseOr400(messageSchema, req.body, res);
  if (!payload) return;

  const recipient = await db.query(
    `
      SELECT id
      FROM users
      WHERE id = $1 AND (
        id = $2 OR landlord_id = $2 OR (role='landlord' AND id = $3)
      )
    `,
    [payload.recipientId, req.user!.landlordId, req.user!.landlordId]
  );
  if (!recipient.rowCount) {
    res.status(404).json({ message: "Recipient not found." });
    return;
  }

  const result = await db.query(
    `
      INSERT INTO messages(landlord_id, sender_id, recipient_id, body)
      VALUES($1, $2, $3, $4)
      RETURNING *
    `,
    [req.user!.landlordId, req.user!.id, payload.recipientId, payload.body]
  );
  res.status(201).json(result.rows[0]);
});
