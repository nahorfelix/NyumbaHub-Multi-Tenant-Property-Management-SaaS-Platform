import { db } from "../db.js";
import { config } from "../config.js";
import { sendEmail } from "./mailer.js";

const currentMonth = (): string => {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
};

const dueDateForMonth = (paymentMonth: string, day: number): Date => {
  const [year, month] = paymentMonth.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

const formatMoney = (value: string | number): string => Number(value).toFixed(2);

export const runRentReminderCycle = async (source: "scheduler" | "manual" = "scheduler") => {
  const month = currentMonth();

  // Create missing payment rows for active leases in current month.
  await db.query(
    `
      INSERT INTO payments(lease_id, landlord_id, tenant_id, payment_month, amount, status)
      SELECT l.id, l.landlord_id, l.tenant_id, $1, l.monthly_rent,
             CASE WHEN EXTRACT(DAY FROM NOW())::int > l.payment_day_of_month THEN 'overdue'::payment_status
                  ELSE 'pending'::payment_status
             END
      FROM leases l
      LEFT JOIN payments p ON p.lease_id = l.id AND p.payment_month = $1
      WHERE p.id IS NULL
        AND (l.end_date IS NULL OR l.end_date >= CURRENT_DATE)
      ON CONFLICT (lease_id, payment_month) DO NOTHING
    `,
    [month]
  );

  // Turn pending into overdue once due day has passed.
  await db.query(
    `
      UPDATE payments p
      SET status = 'overdue'
      FROM leases l
      WHERE p.lease_id = l.id
        AND p.payment_month = $1
        AND p.status = 'pending'
        AND EXTRACT(DAY FROM NOW())::int > l.payment_day_of_month
    `,
    [month]
  );

  const candidates = await db.query(
    `
      SELECT
        p.id AS payment_id,
        p.amount,
        p.payment_month,
        p.status,
        l.payment_day_of_month,
        t.id AS tenant_id,
        t.name AS tenant_name,
        t.email AS tenant_email,
        ll.id AS landlord_id,
        ll.name AS landlord_name,
        pr.title AS property_title
      FROM payments p
      JOIN leases l ON l.id = p.lease_id
      JOIN users t ON t.id = p.tenant_id
      JOIN users ll ON ll.id = p.landlord_id
      JOIN properties pr ON pr.id = l.property_id
      WHERE p.status IN ('pending', 'overdue')
        AND p.payment_month = $1
        AND NOT EXISTS (
          SELECT 1
          FROM reminder_logs rl
          WHERE rl.payment_id = p.id
            AND rl.created_at >= NOW() - INTERVAL '24 hours'
        )
      ORDER BY p.created_at ASC
    `,
    [month]
  );

  let sent = 0;
  for (const reminder of candidates.rows) {
    const dueDate = dueDateForMonth(reminder.payment_month, reminder.payment_day_of_month);
    const now = new Date();
    const diffDays = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (reminder.status === "pending" && diffDays > config.reminderLookaheadDays) {
      continue;
    }

    const subject =
      reminder.status === "overdue"
        ? `Overdue rent payment: ${reminder.property_title}`
        : `Upcoming rent due: ${reminder.property_title}`;

    const body =
      reminder.status === "overdue"
        ? `Hi ${reminder.tenant_name}, your rent payment for ${reminder.property_title} (${reminder.payment_month}) is overdue. Amount due: $${formatMoney(reminder.amount)}. Please upload payment proof in your tenant dashboard.`
        : `Hi ${reminder.tenant_name}, this is a reminder that your rent for ${reminder.property_title} (${reminder.payment_month}) is due on day ${reminder.payment_day_of_month}. Amount: $${formatMoney(reminder.amount)}.`;

    const delivery = await sendEmail(reminder.tenant_email, subject, body);
    sent += 1;

    await db.query(
      `
        INSERT INTO reminder_logs(payment_id, tenant_id, landlord_id, recipient, status, metadata)
        VALUES($1, $2, $3, $4, $5, $6)
      `,
      [
        reminder.payment_id,
        reminder.tenant_id,
        reminder.landlord_id,
        reminder.tenant_email,
        delivery,
        JSON.stringify({ source, subject, status: reminder.status })
      ]
    );
  }

  return { checked: candidates.rowCount ?? 0, sent };
};

let timer: NodeJS.Timeout | null = null;

export const startReminderScheduler = (): void => {
  if (!config.reminderEnabled) {
    console.log("Rent reminder scheduler is disabled.");
    return;
  }

  const execute = async () => {
    try {
      const result = await runRentReminderCycle("scheduler");
      if (result.sent > 0) {
        console.log(`Reminder scheduler: sent ${result.sent} emails.`);
      }
    } catch (error) {
      console.error("Reminder scheduler failed:", error);
    }
  };

  void execute();
  timer = setInterval(execute, config.reminderCronMs);
  timer.unref();
  console.log(`Reminder scheduler started (every ${config.reminderCronMs}ms).`);
};
