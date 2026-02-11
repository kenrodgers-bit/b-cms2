import { useEffect, useMemo, useState } from "react";
import { http } from "../api/http";

export function Dashboard({ user, onLogout }) {
  const [inventory, setInventory] = useState([]);
  const [requests, setRequests] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [message, setMessage] = useState("");

  const lowStockItems = useMemo(() => inventory.filter((x) => x.lowStock), [inventory]);

  async function loadAll() {
    const [invRes, reqRes, depRes] = await Promise.all([
      http.get("/inventory"),
      http.get("/requests"),
      http.get("/departments")
    ]);
    setInventory(invRes.data);
    setRequests(reqRes.data);
    setDepartments(depRes.data);

    if (user.role === "ADMIN") {
      const auditRes = await http.get("/audit");
      setAuditLogs(auditRes.data);
    }
  }

  useEffect(() => {
    loadAll().catch(() => setMessage("Failed to load dashboard data"));
  }, []);

  async function createRequest(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const inventoryItemId = form.get("inventoryItemId");
    const requestedQuantity = Number(form.get("requestedQuantity"));
    if (!inventoryItemId || !requestedQuantity) return;

    await http.post("/requests", {
      items: [{ inventoryItemId, requestedQuantity }]
    });
    setMessage("Request submitted");
    e.currentTarget.reset();
    await loadAll();
  }

  async function reviewRequest(requestId, decision) {
    const request = requests.find((r) => r.id === requestId);
    const items = request.items.map((item) => {
      if (decision === "REJECTED") {
        return { requestItemId: item.id, approvedQuantity: 0 };
      }

      if (decision === "PARTIALLY_APPROVED") {
        const value = window.prompt(
          `Approved quantity for ${item.inventoryItem.name} (requested ${item.requestedQuantity}):`,
          String(item.requestedQuantity)
        );
        const approved = Math.max(0, Math.min(item.requestedQuantity, Number(value || 0)));
        return { requestItemId: item.id, approvedQuantity: approved };
      }

      return { requestItemId: item.id, approvedQuantity: item.requestedQuantity };
    });

    await http.patch(`/requests/${requestId}/review`, {
      decision,
      items
    });
    setMessage(`Request ${decision.toLowerCase().replaceAll("_", " ")}`);
    await loadAll();
  }

  async function exportExcel() {
    const res = await http.get("/reports/inventory.xlsx", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank");
  }

  async function exportPdf() {
    const res = await http.get("/reports/audit.pdf", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank");
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div>
          <h2>Welcome, {user.fullName}</h2>
          <p>
            {user.role} {user.department ? `| ${user.department}` : ""}
          </p>
        </div>
        <button className="pill-btn danger" onClick={onLogout}>
          Logout
        </button>
      </header>

      {message && <div className="info">{message}</div>}

      <section className="grid">
        <article className="card">
          <h3>Inventory</h3>
          <p>{inventory.length} items tracked</p>
          <ul className="compact-list">
            {inventory.slice(0, 8).map((item) => (
              <li key={item.id}>
                {item.name} ({item.department.name}) - {item.quantity} {item.unit}
              </li>
            ))}
          </ul>
        </article>

        <article className="card">
          <h3>Low Stock Alerts</h3>
          <p>{lowStockItems.length} items at/under threshold</p>
          <ul className="compact-list">
            {lowStockItems.slice(0, 8).map((item) => (
              <li key={item.id}>
                {item.name} - {item.quantity}/{item.lowStockThreshold}
              </li>
            ))}
          </ul>
        </article>
      </section>

      {user.role === "STAFF" && (
        <section className="card">
          <h3>Submit Commodity Request</h3>
          <form className="inline-form" onSubmit={createRequest}>
            <select name="inventoryItemId" required>
              <option value="">Select inventory item</option>
              {inventory.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.quantity} {item.unit})
                </option>
              ))}
            </select>
            <input name="requestedQuantity" type="number" min="1" placeholder="Qty" required />
            <button className="pill-btn">Submit Request</button>
          </form>
        </section>
      )}

      {user.role === "ADMIN" && (
        <section className="card">
          <h3>Pending Requests</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests
                  .filter((r) => r.status === "PENDING")
                  .map((r) => (
                    <tr key={r.id}>
                      <td>{r.createdBy.fullName}</td>
                      <td>{r.department.name}</td>
                      <td>{r.status}</td>
                      <td className="action-cell">
                        <button className="pill-btn small" onClick={() => reviewRequest(r.id, "APPROVED")}>
                          Approve
                        </button>
                        <button className="pill-btn small warn" onClick={() => reviewRequest(r.id, "PARTIALLY_APPROVED")}>
                          Partial
                        </button>
                        <button className="pill-btn small danger" onClick={() => reviewRequest(r.id, "REJECTED")}>
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {user.role === "ADMIN" && (
        <section className="card">
          <h3>Admin Controls</h3>
          <p>{departments.length} departments available</p>
          <div className="actions">
            <button className="pill-btn" onClick={exportExcel}>
              Export Inventory (Excel)
            </button>
            <button className="pill-btn" onClick={exportPdf}>
              Export Audit Logs (PDF)
            </button>
          </div>
          <p className="muted">Audit entries loaded: {auditLogs.length}</p>
        </section>
      )}
    </div>
  );
}
