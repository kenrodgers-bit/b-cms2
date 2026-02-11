import express from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logAudit } from "../services/auditService.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const where = req.user.role === "ADMIN" ? {} : { createdById: req.user.id };

  const requests = await prisma.stockRequest.findMany({
    where,
    include: {
      department: true,
      createdBy: true,
      reviewedBy: true,
      items: { include: { inventoryItem: true } }
    },
    orderBy: { createdAt: "desc" }
  });

  res.json(requests);
});

router.post("/", requireAuth, requireRole("STAFF"), async (req, res) => {
  const schema = z.object({
    notes: z.string().max(300).optional(),
    items: z
      .array(
        z.object({
          inventoryItemId: z.string().min(5),
          requestedQuantity: z.number().int().min(1)
        })
      )
      .min(1)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const itemIds = parsed.data.items.map((i) => i.inventoryItemId);
  const inventoryItems = await prisma.inventoryItem.findMany({
    where: { id: { in: itemIds }, departmentId: req.user.departmentId }
  });

  if (inventoryItems.length !== itemIds.length) {
    return res.status(400).json({ message: "Some inventory items are invalid for your department" });
  }

  const request = await prisma.stockRequest.create({
    data: {
      notes: parsed.data.notes,
      departmentId: req.user.departmentId,
      createdById: req.user.id,
      items: {
        create: parsed.data.items.map((i) => ({
          inventoryItemId: i.inventoryItemId,
          requestedQuantity: i.requestedQuantity
        }))
      }
    },
    include: { items: true }
  });

  await logAudit({
    userId: req.user.id,
    action: "CREATE",
    entityType: "STOCK_REQUEST",
    entityId: request.id,
    description: `Submitted stock request with ${request.items.length} item(s)`
  });

  res.status(201).json(request);
});

router.patch("/:id/review", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const schema = z.object({
    decision: z.enum(["APPROVED", "REJECTED", "PARTIALLY_APPROVED"]),
    adminComment: z.string().max(300).optional(),
    items: z
      .array(
        z.object({
          requestItemId: z.string().min(5),
          approvedQuantity: z.number().int().min(0)
        })
      )
      .optional()
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload" });

  const request = await prisma.stockRequest.findUnique({
    where: { id: req.params.id },
    include: { items: true, createdBy: true }
  });

  if (!request) return res.status(404).json({ message: "Request not found" });
  if (request.createdById === req.user.id) {
    return res.status(403).json({ message: "You cannot approve your own request" });
  }
  if (request.status !== "PENDING") {
    return res.status(400).json({ message: "Request already reviewed" });
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.items?.length) {
      for (const item of parsed.data.items) {
        const requestItem = request.items.find((x) => x.id === item.requestItemId);
        if (!requestItem) continue;

        await tx.stockRequestItem.update({
          where: { id: item.requestItemId },
          data: { approvedQuantity: item.approvedQuantity }
        });

        if (parsed.data.decision !== "REJECTED" && item.approvedQuantity > 0) {
          const inventory = await tx.inventoryItem.findUnique({ where: { id: requestItem.inventoryItemId } });
          if (!inventory) continue;
          const nextQty = Math.max(0, inventory.quantity - item.approvedQuantity);
          await tx.inventoryItem.update({
            where: { id: requestItem.inventoryItemId },
            data: { quantity: nextQty }
          });
        }
      }
    }

    await tx.stockRequest.update({
      where: { id: request.id },
      data: {
        status: parsed.data.decision,
        adminComment: parsed.data.adminComment,
        reviewedById: req.user.id
      }
    });
  });

  await logAudit({
    userId: req.user.id,
    action: "REVIEW",
    entityType: "STOCK_REQUEST",
    entityId: request.id,
    description: `Request marked as ${parsed.data.decision}`
  });

  res.json({ message: "Request reviewed" });
});

export default router;
