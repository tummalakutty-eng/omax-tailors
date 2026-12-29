import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { getOrder, listOrders, updateOrderStatus } from "../services/orderService";

export default function OrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [order, setOrder] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Orders");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true); setError("");
      try {
        if (id) setOrder(await getOrder(id));
        else setOrders(await listOrders({ status }));
      } catch (e) { setError(e.message); }
      setLoading(false);
    }
    load();
  }, [id, status]);

  async function changeStatus(next) { try { const updated = await updateOrderStatus(id, next); setOrder(updated); } catch (e) { setError(e.message); } }

  if (loading) return <div className="loading-state"><div className="spinner" />Loading...</div>;
  if (error) return <div className="alert error">{error}</div>;

  if (!id) {
    const filtered = orders.filter((row) => {
      const text = `${row.order_number || ""} ${row.customers?.name || row.customers?.customer_name || ""}`.toLowerCase();
      return text.includes(search.toLowerCase());
    });
    return (
      <div>
        <div className="page-heading"><div><h1>Orders</h1><p>Track tailoring work from start to delivery</p></div><button className="primary-button" onClick={() => navigate("/orders/new")}><Plus />New Order</button></div>
        <section className="panel">
          <div className="filter-row"><div className="search-box"><Search /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order or customer" /></div><select value={status} onChange={(e) => setStatus(e.target.value)}>{["All Orders","Pending","In Progress","Completed","Delivered","Cancelled"].map((x) => <option key={x}>{x}</option>)}</select></div>
          {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Order Number</th><th>Customer</th><th>Phone</th><th>Garments</th><th>Order Date</th><th>Delivery Date</th><th>Total</th><th>Status</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id}><td><button className="text-link" onClick={() => navigate(`/orders/${row.id}`)}>{row.order_number || `#${String(row.id).slice(0,8)}`}</button></td><td>{row.customers?.name || row.customers?.customer_name || "Unassigned"}</td><td>{row.customers?.phone || row.customers?.phone_number || "—"}</td><td>{row.order_garments?.map((x) => x.garment_type).join(", ") || "—"}</td><td>{row.order_date || "—"}</td><td>{row.delivery_date || "—"}</td><td>₹{Number(row.total_amount || 0).toLocaleString("en-IN")}</td><td><span className={`status ${String(row.status || "").toLowerCase().replaceAll(" ","-")}`}>{row.status || "Pending"}</span></td></tr>)}</tbody></table></div> : <div className="empty-state"><ShoppingBagIcon /><h3>No orders found</h3><p>Try another filter or create a new order.</p></div>}
        </section>
      </div>
    );
  }

  const paid = (order?.payments || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return (
    <div>
      <div className="page-heading"><div><h1>Order {order?.order_number || `#${String(order?.id || "").slice(0,8)}`}</h1><p>Order details and status</p></div><select className="status-select" value={order?.status || "Pending"} onChange={(e) => changeStatus(e.target.value)}>{["Pending","In Progress","Completed","Delivered","Cancelled"].map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="order-detail-grid"><section className="panel"><h2>Customer</h2><p><strong>{order?.customers?.name || order?.customers?.customer_name || "Unassigned"}</strong></p><p>{order?.customers?.phone || order?.customers?.phone_number || "No phone"}</p></section><section className="panel"><h2>Dates</h2><p>Order: {order?.order_date || "—"}</p><p>Delivery: {order?.delivery_date || "—"}</p></section><section className="panel"><h2>Payment</h2><p>Total: ₹{Number(order?.total_amount || 0).toLocaleString("en-IN")}</p><p>Paid: ₹{paid.toLocaleString("en-IN")}</p><p>Balance: ₹{(Number(order?.total_amount || 0)-paid).toLocaleString("en-IN")}</p></section></div>
      <section className="panel"><h2>Measurements</h2>{order?.shirt_measurements?.length ? <div className="mini-grid">{[1,2,3,4,5,6].map((n) => <div key={n}><span>Shirt Measurement {n}</span><strong>{order.shirt_measurements[0][`measurement_${n}`] ?? "—"}</strong></div>)}</div> : null}{order?.pant_measurements?.length ? <div className="mini-grid"><h3>Pant</h3>{[1,2,3,4,5,6].map((n) => <div key={n}><span>Measurement {n}</span><strong>{order.pant_measurements[0][`measurement_${n}`] ?? "—"}</strong></div>)}</div> : null}{!order?.shirt_measurements?.length && !order?.pant_measurements?.length && <p className="muted">No measurements saved.</p>}</section>
    </div>
  );
}
