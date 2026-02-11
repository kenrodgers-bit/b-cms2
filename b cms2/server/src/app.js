import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "./middleware/errorHandler.js";
import auditRoutes from "./routes/audit.js";
import authRoutes from "./routes/auth.js";
import departmentRoutes from "./routes/departments.js";
import inventoryRoutes from "./routes/inventory.js";
import reportRoutes from "./routes/reports.js";
import requestRoutes from "./routes/requests.js";
import userRoutes from "./routes/users.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/audit", auditRoutes);
app.use("/api/reports", reportRoutes);

app.use(errorHandler);

export default app;
