import express from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logAudit } from "../services/auditService.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const departments = await prisma.department.findMany({ orderBy: { name: "asc" } });
  res.json(departments);
});

router.post("/", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const parsed = z.object({ name: z.string().min(2) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const department = await prisma.department.create({ data: { name: parsed.data.name } });
  await logAudit({
    userId: req.user.id,
    action: "CREATE",
    entityType: "DEPARTMENT",
    entityId: department.id,
    description: `Created department ${department.name}`
  });
  res.status(201).json(department);
});

export default router;
