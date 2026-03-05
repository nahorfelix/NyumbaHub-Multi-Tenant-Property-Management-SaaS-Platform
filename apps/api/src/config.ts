import dotenv from "dotenv";

dotenv.config();

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

export const config = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
  uploadDir: process.env.UPLOAD_DIR ?? "uploads",
  appOrigin: process.env.APP_ORIGIN ?? "http://localhost:3000",
  reminderEnabled: (process.env.REMINDER_ENABLED ?? "true").toLowerCase() === "true",
  reminderCronMs: Number(process.env.REMINDER_CRON_MS ?? 3600000),
  reminderLookaheadDays: Number(process.env.REMINDER_LOOKAHEAD_DAYS ?? 3),
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: Number(process.env.SMTP_PORT ?? 1025),
  smtpSecure: (process.env.SMTP_SECURE ?? "false").toLowerCase() === "true",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom: process.env.SMTP_FROM ?? "no-reply@propertysaas.com"
};
