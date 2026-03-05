import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8)
});

export const propertySchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  location: z.string().min(2),
  propertyType: z.enum(["house", "apartment", "studio", "other"]),
  monthlyRent: z.number().positive(),
  depositAmount: z.number().nonnegative(),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().int().nonnegative(),
  amenities: z.array(z.string()).default([])
});

export const leaseSchema = z.object({
  tenantId: z.string().uuid(),
  propertyId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monthlyRent: z.number().positive(),
  depositAmount: z.number().nonnegative(),
  paymentDayOfMonth: z.number().int().min(1).max(28)
});

export const paymentSchema = z.object({
  leaseId: z.string().uuid(),
  paymentMonth: z.string().regex(/^\d{4}-\d{2}$/),
  amount: z.number().positive(),
  status: z.enum(["paid", "pending", "overdue"]).default("pending")
});

export const messageSchema = z.object({
  recipientId: z.string().uuid(),
  body: z.string().min(1).max(2000)
});
