import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Plus, Search, ShoppingBag } from "lucide-react";
import { getOrder, listOrders, updateOrderStatus } from "../services/orderService";
import { decimalToFraction } from "../utils/measurementUtils";
import { calculatePaymentSummary, formatCurrency } from "../utils/paymentUtils";

const statuses = ["Pending", "In Progress", "Completed", "Delivered", "Cancelled"];
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

function formatDate(value) {
  if (!value) return "—";
  const text = String(value);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
  const date = dateOnly
    ? new Date(`${text}T12:00:00Z`)
    : new Date(text);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function summarizeGarments(garments) {
  const counts = (garments || []).reduce((result, garment) => {
    const type = String(garment.garment_type || "").toUpperCase();
    if (type === "SHIRT" || type === "PANT") result[type] += 1;
    return result;
  }, { SHIRT: 0, PANT: 0 });

  return [
    counts.SHIRT ? `${counts.SHIRT} Shirt${counts.SHIRT === 1 ? "" : "s"}` : null,
    counts.PANT ? `${counts.PANT} Pant${counts.PANT === 1 ? "" : "s"}` : null,
  ].filter(Boolean).join(", ") || "—";
}

export default function OrderDetails() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [order, setOrder] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Orders");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (orderId) {
          const result = await getOrder(orderId);
          if (!result) throw new Error("Order was not found.");
          if (active) setOrder(result);
        } else {
          const result = await listOrders({ status });
          if (active) setOrders(result);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load order data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [orderId, status]);

  async function changeStatus(nextStatus) {
    setError("");
    try {
      const updated = await updateOrderStatus(orderId, nextStatus);
      setOrder(updated);
    } catch (statusError) {
      setError(statusError.message || "Unable to update order status.");
    }
  }

  if (loading) return <div className="loading-state"><div className="spinner" />Loading...</div>;
  if (error) return <div className="alert error" role="alert">{error}</div>;

  if (!orderId) {
    const filtered = orders.filter((row) => {
      const text = `${row.order_number ?? ""} ${row.customers?.name || row.customers?.customer_name || ""} ${row.customers?.phone || row.customers?.phone_number || ""}`.toLowerCase();
      return text.includes(search.trim().toLowerCase());
    });
    return (
      <div className="orders-page">
        <div className="page-heading orders-heading"><div><h1>Orders</h1><p>Track tailoring work from start to delivery.</p></div><button type="button" className="primary-button" onClick={() => navigate("/orders/new")}><Plus />New Order</button></div>
        <section className="panel">
          <div className="orders-filter-row">
            <div className="search-box orders-search"><Search /><input aria-label="Search orders" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, phone or order number" /></div>
            <select aria-label="Filter by order status" value={status} onChange={(event) => setStatus(event.target.value)}>{["All Orders", ...statuses].map((item) => <option key={item}>{item}</option>)}</select>
          </div>
          {filtered.length
            ? <>
              <div className="table-wrap orders-desktop">
                <table className="orders-table">
                  <thead><tr><th>Order No.</th><th>Customer</th><th>Phone</th><th>Garments</th><th>Order Date</th><th>Delivery Date</th><th>Total</th><th>Tailoring Status</th><th>Payment Status</th><th>Action</th></tr></thead>
                  <tbody>{filtered.map((row) => {
                    const orderNumber = row.order_number ?? `#${String(row.order_id).slice(0, 8)}`;
                    const paymentStatus = calculatePaymentSummary(row.total_amount, row.payments).paymentStatus;
                    return <tr key={row.order_id}>
                      <td><button type="button" className="text-link" onClick={() => navigate(`/orders/${row.order_id}`)}>{orderNumber}</button></td>
                      <td>{row.customers?.name || row.customers?.customer_name || "Unassigned"}</td>
                      <td>{row.customers?.phone || row.customers?.phone_number || "—"}</td>
                      <td>{summarizeGarments(row.order_garments)}</td>
                      <td>{formatDate(row.order_date)}</td>
                      <td>{row.delivery_date ? formatDate(row.delivery_date) : "Not set"}</td>
                      <td>{formatCurrency(row.total_amount)}</td>
                      <td><span className={`status ${String(row.status || "").toLowerCase().replaceAll(" ", "-")}`}>{row.status || "Pending"}</span></td>
                      <td><span className={`payment-status ${paymentStatus.toLowerCase().replaceAll(" ", "-")}`}>{paymentStatus}</span></td>
                      <td><button type="button" className="text-link" onClick={() => navigate(`/orders/${row.order_id}`)}>View</button></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="orders-mobile-list">
                {filtered.map((row) => <article className="order-mobile-card" key={row.order_id}>
                  <div className="order-mobile-heading">
                    <button type="button" className="text-link" onClick={() => navigate(`/orders/${row.order_id}`)}>Order {row.order_number ?? `#${String(row.order_id).slice(0, 8)}`}</button>
                    <div className="order-mobile-statuses">
                      <div><small>Tailoring</small><span className={`status ${String(row.status || "").toLowerCase().replaceAll(" ", "-")}`}>{row.status || "Pending"}</span></div>
                      <div><small>Payment</small><span className={`payment-status ${calculatePaymentSummary(row.total_amount, row.payments).paymentStatus.toLowerCase().replaceAll(" ", "-")}`}>{calculatePaymentSummary(row.total_amount, row.payments).paymentStatus}</span></div>
                    </div>
                  </div>
                  <div className="order-mobile-grid">
                    <div><span>Customer</span><strong>{row.customers?.name || row.customers?.customer_name || "Unassigned"}</strong></div>
                    <div><span>Phone</span><strong>{row.customers?.phone || row.customers?.phone_number || "—"}</strong></div>
                    <div><span>Garments</span><strong>{summarizeGarments(row.order_garments)}</strong></div>
                    <div><span>Total</span><strong>{formatCurrency(row.total_amount)}</strong></div>
                    <div><span>Order Date</span><strong>{formatDate(row.order_date)}</strong></div>
                    <div><span>Delivery Date</span><strong>{row.delivery_date ? formatDate(row.delivery_date) : "Not set"}</strong></div>
                  </div>
                  <button type="button" className="secondary-button order-mobile-action" onClick={() => navigate(`/orders/${row.order_id}`)}>View order</button>
                </article>)}
              </div>
            </>
            : <div className="empty-state"><ShoppingBag /><h3>No orders found</h3><p>Try another filter or create a new order.</p></div>}
        </section>
      </div>
    );
  }

  const paymentSummary = calculatePaymentSummary(order.total_amount, order.payments);
  const orderNumber = order.order_number ?? location.state?.createdOrderNumber;
  const garmentCounts = { SHIRT: 0, PANT: 0 };
  return (
    <div className="order-detail-page">
      <div className="page-heading"><div><h1>Order {orderNumber || `#${String(order.order_id).slice(0, 8)}`}</h1><p>Order details and status</p></div><div className="heading-actions"><button type="button" className="primary-button" onClick={() => navigate(`/payments?orderId=${order.order_id}`)}>Record Payment</button><label className="order-status-control">Tailoring status<select className="status-select" value={order.status || "Pending"} onChange={(event) => changeStatus(event.target.value)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label></div></div>
      <div className="order-detail-grid">
        <section className="panel"><h2>Customer</h2><p><strong>{order.customers?.name || order.customers?.customer_name || "Unassigned"}</strong></p><p>{order.customers?.phone || order.customers?.phone_number || "No phone"}</p></section>
        <section className="panel"><h2>Dates</h2><p>Order: {formatDate(order.order_date)}</p><p>Delivery: {order.delivery_date ? formatDate(order.delivery_date) : "Not set"}</p></section>
        <section className="panel"><h2>Payment</h2><p>Total: {formatCurrency(paymentSummary.totalAmount)}</p><p>Paid: {formatCurrency(paymentSummary.totalPaid)}</p><p>Balance: {formatCurrency(paymentSummary.remainingBalance)}</p><p className="order-payment-status">Payment status: <span className={`payment-status ${paymentSummary.paymentStatus.toLowerCase().replaceAll(" ", "-")}`}>{paymentSummary.paymentStatus}</span></p></section>
        <section className="panel"><h2>Notes</h2><p>{order.notes || "No notes"}</p></section>
      </div>
      <section className="panel">
        <h2>Garments and Measurements</h2>
        {order.order_garments?.length
          ? <div className="measurement-history">{order.order_garments.map((garment) => {
            const isShirt = garment.garment_type === "SHIRT";
            const type = isShirt ? "SHIRT" : "PANT";
            garmentCounts[type] += 1;
            const measurement = (isShirt ? garment.shirt_measurements : garment.pant_measurements)?.[0];
            return <article key={garment.garment_id}>
              <h3>{isShirt ? "Shirt" : "Pant"} {garmentCounts[type]}</h3>
              {measurement
                ? <div className="mini-grid">{[1, 2, 3, 4, 5, 6].map((number) => {
                  const value = measurement[`measurement_${number}`];
                  return <div key={number}><span>Measurement {number}</span><strong>{value == null ? "—" : `${decimalToFraction(value)} in`}</strong></div>;
                })}</div>
                : <p className="muted">No measurements saved.</p>}
              {isShirt && measurement && <p className="muted">Design: {measurement.design_type || "—"} · Sleeve: {measurement.sleeve_type || "—"} · Inner pocket: {measurement.inner_pocket == null ? "—" : measurement.inner_pocket ? "Yes" : "No"}</p>}
              {!isShirt && measurement && <p className="muted">Pocket position: {measurement.pocket_position || "—"} · Inner pocket: {measurement.inner_pocket == null ? "—" : measurement.inner_pocket ? "Yes" : "No"}</p>}
            </article>;
          })}</div>
          : <p className="muted">No garments saved.</p>}
      </section>
      <section className="panel">
        <h2>Payment History</h2>
        {order.payments?.length
          ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody>{order.payments.map((payment) => <tr key={payment.payment_id}><td>{formatDate(payment.payment_date)}</td><td>{formatCurrency(payment.amount)}</td><td>{payment.payment_method || "—"}</td><td>{payment.notes || "—"}</td></tr>)}</tbody></table></div>
          : <p className="muted">No payments recorded.</p>}
      </section>
    </div>
  );
}
