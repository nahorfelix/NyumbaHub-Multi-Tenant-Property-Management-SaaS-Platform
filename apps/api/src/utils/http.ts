import type { Response } from "express";
import type { ZodSchema } from "zod";

export const parseOr400 = <T>(
  schema: ZodSchema<T>,
  payload: unknown,
  res: Response
): T | null => {
  const result = schema.safeParse(payload);
  if (!result.success) {
    res.status(400).json({
      message: "Validation failed",
      errors: result.error.flatten()
    });
    return null;
  }
  return result.data;
};
