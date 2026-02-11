import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

export async function buildInventoryExcel(items) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Inventory");
  sheet.columns = [
    { header: "Department", key: "department", width: 20 },
    { header: "Item", key: "name", width: 28 },
    { header: "Unit", key: "unit", width: 12 },
    { header: "Quantity", key: "quantity", width: 12 },
    { header: "Low Threshold", key: "lowStockThreshold", width: 14 }
  ];

  items.forEach((item) => {
    sheet.addRow({
      department: item.department.name,
      name: item.name,
      unit: item.unit,
      quantity: item.quantity,
      lowStockThreshold: item.lowStockThreshold
    });
  });

  return workbook.xlsx.writeBuffer();
}

export function buildAuditPdf(logs) {
  const doc = new PDFDocument({ margin: 30 });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));

  doc.fontSize(18).text("Lab Inventory Audit Report", { underline: true });
  doc.moveDown();

  logs.forEach((log) => {
    doc
      .fontSize(11)
      .text(
        `[${new Date(log.createdAt).toLocaleString()}] ${log.user.fullName} (${log.user.role}) - ${log.action} ${log.entityType} ${log.entityId}`
      )
      .fontSize(10)
      .text(log.description)
      .moveDown(0.8);
  });

  doc.end();

  return new Promise((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
}
