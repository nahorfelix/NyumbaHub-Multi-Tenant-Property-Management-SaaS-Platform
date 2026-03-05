import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { parseOr400 } from "../utils/http.js";

const applySchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  message: z.string().optional()
});

export const publicRouter = Router();

publicRouter.get("/properties", async (req, res) => {
  const { location, propertyType, minPrice, maxPrice } = req.query;
  const params: Array<string | number> = [];
  const filters: string[] = ["is_public = TRUE", "occupancy = 'vacant'"];

  if (location) {
    params.push(`%${String(location)}%`);
    filters.push(`location ILIKE $${params.length}`);
  }
  if (propertyType) {
    params.push(String(propertyType));
    filters.push(`property_type = $${params.length}`);
  }
  if (minPrice) {
    params.push(Number(minPrice));
    filters.push(`monthly_rent >= $${params.length}`);
  }
  if (maxPrice) {
    params.push(Number(maxPrice));
    filters.push(`monthly_rent <= $${params.length}`);
  }

  const result = await db.query(
    `
      SELECT p.*, COALESCE(json_agg(pi.url) FILTER (WHERE pi.url IS NOT NULL), '[]') AS images
      FROM properties p
      LEFT JOIN property_images pi ON pi.property_id = p.id
      WHERE ${filters.join(" AND ")}
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `,
    params
  );
  res.json(result.rows);
});

publicRouter.get("/properties/:id", async (req, res) => {
  const { id } = req.params;
  const result = await db.query(
    `
      SELECT p.*, u.name AS landlord_name, u.email AS landlord_email,
      COALESCE(json_agg(pi.url) FILTER (WHERE pi.url IS NOT NULL), '[]') AS images
      FROM properties p
      JOIN users u ON u.id = p.landlord_id
      LEFT JOIN property_images pi ON pi.property_id = p.id
      WHERE p.id = $1 AND p.is_public = TRUE
      GROUP BY p.id, u.name, u.email
    `,
    [id]
  );
  if (!result.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }
  res.json(result.rows[0]);
});

publicRouter.post("/properties/:id/apply", async (req, res) => {
  const payload = parseOr400(applySchema, req.body, res);
  if (!payload) return;

  const propertyResult = await db.query(
    `SELECT id FROM properties WHERE id = $1 AND is_public = TRUE`,
    [req.params.id]
  );
  if (!propertyResult.rowCount) {
    res.status(404).json({ message: "Property not found." });
    return;
  }

  await db.query(
    `
      INSERT INTO rental_applications(property_id, full_name, email, phone, message)
      VALUES ($1, $2, $3, $4, $5)
    `,
    [req.params.id, payload.fullName, payload.email, payload.phone ?? null, payload.message ?? null]
  );

  res.status(201).json({ message: "Application submitted successfully." });
});
