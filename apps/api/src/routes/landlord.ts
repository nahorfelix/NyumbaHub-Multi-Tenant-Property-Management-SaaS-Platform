import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { parseOr400 } from "../utils/http.js";
import {
  leaseSchema,
  messageSchema,
  paymentSchema,
  propertySchema,
  registerSchema
} from "../utils/validation.js";
import { hashPassword } from "../utils/auth.js";

export const landlordRouter = Router();

const complaintSchema = z.object({
  complaintId: z.string().uuid(),
  status: z.enum(["open", "in_progress", "resolved"])
});

const profileSchema = z.object({
  companyName: z.string().optional(),
  paymentDetails: z.record(z.string(), z.any())
});

landlordRouter.get("/dashboard", async (req, res) => {
  const landlordId = req.user!.id;
  const [properties, leases, payments, complaints] = await Promise.all([
    db.query(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE occupancy='vacant')::int AS vacant
       FROM properties WHERE landlord_id = $1`,
      [landlordId]
    ),
    db.query(`SELECT COUNT(*)::int AS active_leases FROM leases WHERE landlord_id = $1`, [landlordId]),
    db.query(
      `SELECT COALESCE(SUM(amount), 0)::numeric AS gross_income
       FROM payments
       WHERE landlord_id = $1 AND status = 'paid'`,
      [landlordId]
    ),
    db.query(
      `SELECT COUNT(*)::int AS open_complaints
       FROM complaints WHERE landlord_id = $1 AND status <> 'resolved'`,
      [landlordId]
    )
  ]);

  res.json({
    properties: properties.rows[0],
    leases: leases.rows[0],
    payments: payments.rows[0],
    complaints: complaints.rows[0]
  });
});

landlordRouter.get("/profile", async (req, res) => {
  const result = await db.query(
    `SELECT * FROM landlord_profiles WHERE landlord_id = $1`,
    [req.user!.id]
  );
  res.json(result.rows[0] ?? null);
});

landlordRouter.put("/profile", async (req, res) => {
  const payload = parseOr400(profileSchema, req.body, res);
  if (!payload) return;

  await db.query(
    `
      INSERT INTO landlord_profiles(landlord_id, company_name, payment_details)
      VALUES ($1, $2, $3)
      ON CONFLICT (landlord_id)
      DO UPDATE SET company_name = EXCLUDED.company_name, payment_details = EXCLUDED.payment_details
    `,
    [req.user!.id, payload.companyName ?? null, JSON.stringify(payload.paymentDetails)]
  );
  res.json({ message: "Profile updated." });
});

landlordRouter.post("/tenants", async (req, res) => {
  const payload = parseOr400(registerSchema, req.body, res);
  if (!payload) return;

  const passwordHash = await hashPassword(payload.password);
  const result = await db.query(
    `
      INSERT INTO users(role, landlord_id, name, email, password_hash)
      VALUES ('tenant', $1, $2, $3, $4)
      RETURNING id, role, landlord_id, name, email
    `,
    [req.user!.id, payload.name, payload.email, passwordHash]
  );
  res.status(201).json(result.rows[0]);
});

landlordRouter.get("/tenants", async (req, res) => {
  const result = await db.query(
    `
      SELECT id, name, email, suspended, created_at
      FROM users
      WHERE landlord_id = $1 AND role = 'tenant'
      ORDER BY created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.post("/properties", async (req, res) => {
  const payload = parseOr400(propertySchema, req.body, res);
  if (!payload) return;

  const result = await db.query(
    `
      INSERT INTO properties(
        landlord_id, title, description, location, property_type,
        monthly_rent, deposit_amount, bedrooms, bathrooms, amenities
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *
    `,
    [
      req.user!.id,
      payload.title,
      payload.description,
      payload.location,
      payload.propertyType,
      payload.monthlyRent,
      payload.depositAmount,
      payload.bedrooms,
      payload.bathrooms,
      payload.amenities
    ]
  );
  res.status(201).json(result.rows[0]);
});

landlordRouter.get("/properties", async (req, res) => {
  const result = await db.query(
    `
      SELECT p.*,
      COALESCE(json_agg(pi.url) FILTER (WHERE pi.url IS NOT NULL), '[]') AS images
      FROM properties p
      LEFT JOIN property_images pi ON pi.property_id = p.id
      WHERE p.landlord_id = $1
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.post("/properties/:propertyId/images", async (req, res) => {
  const imageSchema = z.object({ url: z.string().url() });
  const payload = parseOr400(imageSchema, req.body, res);
  if (!payload) return;

  const ownedProperty = await db.query(
    `SELECT id FROM properties WHERE id = $1 AND landlord_id = $2`,
    [req.params.propertyId, req.user!.id]
  );
  if (!ownedProperty.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }

  await db.query(
    `INSERT INTO property_images(property_id, url) VALUES($1, $2)`,
    [req.params.propertyId, payload.url]
  );
  res.status(201).json({ message: "Image added." });
});

landlordRouter.post("/leases", async (req, res) => {
  const payload = parseOr400(leaseSchema, req.body, res);
  if (!payload) return;

  const propertyOwned = await db.query(
    `SELECT id FROM properties WHERE id = $1 AND landlord_id = $2`,
    [payload.propertyId, req.user!.id]
  );
  if (!propertyOwned.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }

  const tenantOwned = await db.query(
    `SELECT id FROM users WHERE id = $1 AND role = 'tenant' AND landlord_id = $2`,
    [payload.tenantId, req.user!.id]
  );
  if (!tenantOwned.rowCount) {
    res.status(404).json({ message: "Tenant not found." });
    return;
  }

  const result = await db.query(
    `
      INSERT INTO leases(
        landlord_id, tenant_id, property_id, start_date,
        monthly_rent, deposit_amount, payment_day_of_month
      )
      VALUES($1,$2,$3,$4,$5,$6,$7)
      RETURNING *
    `,
    [
      req.user!.id,
      payload.tenantId,
      payload.propertyId,
      payload.startDate,
      payload.monthlyRent,
      payload.depositAmount,
      payload.paymentDayOfMonth
    ]
  );

  await db.query(
    `UPDATE properties SET occupancy = 'occupied' WHERE id = $1`,
    [payload.propertyId]
  );

  res.status(201).json(result.rows[0]);
});

landlordRouter.get("/leases", async (req, res) => {
  const result = await db.query(
    `
      SELECT l.*, p.title AS property_title, u.name AS tenant_name
      FROM leases l
      JOIN properties p ON p.id = l.property_id
      JOIN users u ON u.id = l.tenant_id
      WHERE l.landlord_id = $1
      ORDER BY l.created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.post("/payments", async (req, res) => {
  const payload = parseOr400(paymentSchema, req.body, res);
  if (!payload) return;

  const lease = await db.query(
    `SELECT id, tenant_id FROM leases WHERE id = $1 AND landlord_id = $2`,
    [payload.leaseId, req.user!.id]
  );
  if (!lease.rowCount) {
    res.status(404).json({ message: "Lease not found." });
    return;
  }

  const leaseRecord = lease.rows[0];
  const result = await db.query(
    `
      INSERT INTO payments(lease_id, landlord_id, tenant_id, payment_month, amount, status)
      VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT (lease_id, payment_month)
      DO UPDATE SET amount = EXCLUDED.amount, status = EXCLUDED.status
      RETURNING *
    `,
    [
      payload.leaseId,
      req.user!.id,
      leaseRecord.tenant_id,
      payload.paymentMonth,
      payload.amount,
      payload.status
    ]
  );
  res.status(201).json(result.rows[0]);
});

landlordRouter.get("/payments", async (req, res) => {
  const result = await db.query(
    `
      SELECT p.*, u.name AS tenant_name, pr.title AS property_title
      FROM payments p
      JOIN leases l ON l.id = p.lease_id
      JOIN users u ON u.id = p.tenant_id
      JOIN properties pr ON pr.id = l.property_id
      WHERE p.landlord_id = $1
      ORDER BY p.payment_month DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.get("/complaints", async (req, res) => {
  const result = await db.query(
    `
      SELECT c.*, t.name AS tenant_name, p.title AS property_title
      FROM complaints c
      JOIN users t ON t.id = c.tenant_id
      JOIN properties p ON p.id = c.property_id
      WHERE c.landlord_id = $1
      ORDER BY c.created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.patch("/complaints/:id", async (req, res) => {
  const payload = parseOr400(complaintSchema, { complaintId: req.params.id, ...req.body }, res);
  if (!payload) return;

  const result = await db.query(
    `
      UPDATE complaints SET status = $1
      WHERE id = $2 AND landlord_id = $3
      RETURNING *
    `,
    [payload.status, payload.complaintId, req.user!.id]
  );
  if (!result.rowCount) {
    res.status(404).json({ message: "Complaint not found." });
    return;
  }
  res.json(result.rows[0]);
});

landlordRouter.get("/move-out-notices", async (req, res) => {
  const result = await db.query(
    `
      SELECT n.*, t.name AS tenant_name, p.title AS property_title
      FROM move_out_notices n
      JOIN users t ON t.id = n.tenant_id
      JOIN properties p ON p.id = n.property_id
      WHERE n.landlord_id = $1
      ORDER BY n.created_at DESC
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.get("/messages", async (req, res) => {
  const result = await db.query(
    `
      SELECT m.*, s.name AS sender_name, r.name AS recipient_name
      FROM messages m
      JOIN users s ON s.id = m.sender_id
      JOIN users r ON r.id = m.recipient_id
      WHERE m.landlord_id = $1
      ORDER BY m.created_at DESC
      LIMIT 200
    `,
    [req.user!.id]
  );
  res.json(result.rows);
});

landlordRouter.post("/messages", async (req, res) => {
  const payload = parseOr400(messageSchema, req.body, res);
  if (!payload) return;

  const recipient = await db.query(
    `SELECT id FROM users WHERE id = $1 AND landlord_id = $2`,
    [payload.recipientId, req.user!.id]
  );
  if (!recipient.rowCount) {
    res.status(404).json({ message: "Recipient not found." });
    return;
  }

  const result = await db.query(
    `
      INSERT INTO messages(landlord_id, sender_id, recipient_id, body)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `,
    [req.user!.id, req.user!.id, payload.recipientId, payload.body]
  );
  res.status(201).json(result.rows[0]);
});
