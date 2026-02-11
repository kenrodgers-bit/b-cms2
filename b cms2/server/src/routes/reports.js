import express from "express";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { buildAuditPdf, buildInventoryExcel } from "../services/reportService.js";

const router = express.Router();

router.get("/inventory.xlsx", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const items = await prisma.inventoryItem.findMany({ include: { department: true } });
  const buffer = await buildInventoryExcel(items);

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=inventory-report.xlsx");
  res.send(buffer);
});

router.get("/audit.pdf", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 500
  });

  const pdf = await buildAuditPdf(logs);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=audit-report.pdf");
  res.send(pdf);
});

export default router;
