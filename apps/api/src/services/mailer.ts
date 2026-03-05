import nodemailer from "nodemailer";
import { config } from "../config.js";

const smtpConfigured = Boolean(config.smtpHost);

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: config.smtpUser ? { user: config.smtpUser, pass: config.smtpPass } : undefined
    })
  : null;

export const sendEmail = async (
  to: string,
  subject: string,
  text: string
): Promise<"sent" | "simulated"> => {
  if (!transporter) {
    console.log(`[email:simulated] to=${to} subject="${subject}" body="${text.slice(0, 120)}"`);
    return "simulated";
  }

  await transporter.sendMail({
    from: config.smtpFrom,
    to,
    subject,
    text
  });
  return "sent";
};
