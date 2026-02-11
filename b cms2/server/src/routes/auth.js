import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logAudit } from "../services/auditService.js";

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

const registerAdminSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8)
});

function signToken(user) {
  return jwt.sign({ role: user.role, departmentId: user.departmentId }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn
  });
}

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email }, include: { department: true } });

  if (!user || !user.active) return res.status(401).json({ message: "Invalid credentials" });

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) return res.status(401).json({ message: "Invalid credentials" });

  return res.json({
    token: signToken(user),
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      department: user.department?.name ?? null
    }
  });
});

router.post("/register-admin", async (req, res) => {
  const initKey = req.headers["x-admin-init-key"];
  if (!env.adminInitKey || initKey !== env.adminInitKey) {
    return res.status(403).json({ message: "Invalid init key" });
  }

  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
  if (adminCount > 0) {
    return res.status(409).json({ message: "Admin already exists; use admin panel to create users" });
  }

  const parsed = registerAdminSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash,
      role: "ADMIN"
    }
  });

  return res.status(201).json({ token: signToken(user) });
});

router.get("/me", requireAuth, (req, res) => {
  const { id, fullName, email, role, department } = req.user;
  res.json({ id, fullName, email, role, department: department?.name ?? null });
});

router.post("/reset-password", requireAuth, async (req, res) => {
  const schema = z.object({ newPassword: z.string().min(8) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const hash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: hash }
  });

  await logAudit({
    userId: req.user.id,
    action: "PASSWORD_RESET",
    entityType: "USER",
    entityId: req.user.id,
    description: "User reset account password"
  });

  res.json({ message: "Password updated" });
});

router.post("/create-staff", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    departmentId: z.string().min(5)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const hash = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash: hash,
      departmentId: parsed.data.departmentId,
      role: "STAFF"
    }
  });

  await logAudit({
    userId: req.user.id,
    action: "CREATE",
    entityType: "USER",
    entityId: user.id,
    description: `Created staff account for ${user.email}`
  });

  res.status(201).json({ id: user.id, email: user.email });
});

export default router;
