import express from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logAudit } from "../services/auditService.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const where = req.user.role === "ADMIN" ? {} : { departmentId: req.user.departmentId };
  const items = await prisma.inventoryItem.findMany({
    where,
    include: { department: true },
    orderBy: { updatedAt: "desc" }
  });

  res.json(
    items.map((item) => ({
      ...item,
      lowStock: item.quantity <= item.lowStockThreshold
    }))
  );
});

router.post("/", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2),
      unit: z.string().min(1),
      quantity: z.number().int().min(0),
      lowStockThreshold: z.number().int().min(0),
      departmentId: z.string().min(5)
    })
    .safeParse(req.body);

  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const item = await prisma.inventoryItem.create({ data: parsed.data });

  await logAudit({
    userId: req.user.id,
    action: "CREATE",
    entityType: "INVENTORY_ITEM",
    entityId: item.id,
    description: `Added inventory item ${item.name}`
  });

  res.status(201).json(item);
});

router.patch("/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2).optional(),
      unit: z.string().min(1).optional(),
      quantity: z.number().int().min(0).optional(),
      lowStockThreshold: z.number().int().min(0).optional()
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const item = await prisma.inventoryItem.update({
    where: { id: req.params.id },
    data: parsed.data
  });

  await logAudit({
    userId: req.user.id,
    action: "UPDATE",
    entityType: "INVENTORY_ITEM",
    entityId: item.id,
    description: `Updated inventory item ${item.name}`
  });

  res.json(item);
});

export default router;
