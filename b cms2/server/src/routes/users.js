import express from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logAudit } from "../services/auditService.js";

const router = express.Router();

router.get("/", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const users = await prisma.user.findMany({
    include: { department: true },
    orderBy: { createdAt: "desc" }
  });
  res.json(
    users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      active: u.active,
      department: u.department?.name ?? null
    }))
  );
});

router.patch("/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const parsed = z
    .object({
      fullName: z.string().min(2).optional(),
      active: z.boolean().optional(),
      departmentId: z.string().optional()
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: parsed.data
  });

  await logAudit({
    userId: req.user.id,
    action: "UPDATE",
    entityType: "USER",
    entityId: user.id,
    description: `Updated user ${user.email}`
  });

  res.json({ message: "User updated" });
});

export default router;
