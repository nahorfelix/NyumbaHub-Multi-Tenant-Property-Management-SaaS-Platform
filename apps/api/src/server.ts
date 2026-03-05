import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import multer from "multer";
import { config } from "./config.js";
import { db } from "./db.js";
import { requireAuth, requireRole } from "./middleware/auth.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { landlordRouter } from "./routes/landlord.js";
import { publicRouter } from "./routes/public.js";
import { tenantRouter } from "./routes/tenant.js";
import { startReminderScheduler } from "./services/reminders.js";

const app = express();
const uploadPath = path.resolve(process.cwd(), config.uploadDir);
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadPath,
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^\w.-]/g, "_");
      cb(null, `${Date.now()}_${safeName}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(helmet());
app.use(cors({ origin: config.appOrigin }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));
app.use("/uploads", express.static(uploadPath));

app.get("/health", async (_req, res) => {
  await db.query("SELECT 1");
  res.json({ status: "ok" });
});

app.use("/api/public", publicRouter);
app.use("/api/auth", authRouter);

app.post("/api/files/upload", requireAuth, upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: "File is required." });
    return;
  }
  res.status(201).json({
    url: `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
  });
});

app.use("/api/landlord", requireAuth, requireRole("landlord"), landlordRouter);
app.use("/api/tenant", requireAuth, requireRole("tenant"), tenantRouter);
app.use("/api/admin", requireAuth, requireRole("admin"), adminRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  void next;
  if (error && typeof error === "object" && "code" in error && error.code === "23505") {
    res.status(409).json({ message: "A record with this unique value already exists." });
    return;
  }
  console.error(error);
  res.status(500).json({ message: "Internal server error." });
});

app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}`);
  startReminderScheduler();
});
