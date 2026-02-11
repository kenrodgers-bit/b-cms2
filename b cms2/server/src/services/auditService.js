import { prisma } from "../config/prisma.js";

export async function logAudit({ userId, action, entityType, entityId, description }) {
  return prisma.auditLog.create({
    data: { userId, action, entityType, entityId, description }
  });
}
