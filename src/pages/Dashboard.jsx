import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Search, Shirt, Users, ShoppingBag, CheckCircle2, Clock3, Plus } from "lucide-react";
import { supabase } from "../services/supabase";

async function fetchAllRows(table, columns) {
  const rows = [];
  const pageSize = 1000;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await supabase.from(table).select(columns).range(start, start + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

function displayStatus(status) {
  const labels = {
    PENDING: "Pending",
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
  };
  return labels[status] || status || "Pending";
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({});
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [
          customers,
          orders,
          activeOrders,
          completedOrders,
          shirts,
          trousers,
          recentOrders,
          orderAmounts,
          paymentRows,
        ] = await Promise.all([
          supabase.from("customers").select("id", { count: "exact", head: true }),
          supabase.from("orders").select("id", { count: "exact", head: true }),
          supabase.from("orders").select("id", { count: "exact", head: true }).in("order_status", ["PENDING", "IN_PROGRESS"]),
          supabase.from("orders").select("id", { count: "exact", head: true }).in("order_status", ["COMPLETED", "DELIVERED"]),
          supabase.from("order_garments").select("id", { count: "exact", head: true }).eq("garment_type", "SHIRT"),
          supabase.from("order_garments").select("id", { count: "exact", head: true }).eq("garment_type", "PANT"),
          supabase.from("orders").select("id, order_number, order_date, delivery_date, order_status, total_amount, customers(customer_name, phone_number), order_garments(garment_type)").order("order_date", { ascending: false, nullsFirst: false }).limit(8),
          fetchAllRows("orders", "total_amount"),
          fetchAllRows("payments", "amount"),
        ]);
        const failed = [customers.error, orders.error, activeOrders.error, completedOrders.error, shirts.error, trousers.error, recentOrders.error].find(Boolean);
        if (failed) throw failed;
        const amountTotal = (rows) => rows.reduce((sum, row) => sum + Number(row.total_amount || 0), 0);
        const paymentTotal = paymentRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
        setStats({
          customers: customers.count || 0,
          orders: orders.count || 0,
          active: activeOrders.count || 0,
          completed: completedOrders.count || 0,
          shirts: shirts.count || 0,
          trousers: trousers.count || 0,
          paid: paymentTotal,
          outstanding: amountTotal(orderAmounts) - paymentTotal,
        });
        setRecent(recentOrders.data || []);
      } catch (loadError) {
        setError(loadError.message || "Unable to load dashboard data.");
        setStats({});
        setRecent([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const cards = [
    ["Total Customers", stats.customers, Users, "blue"],
    ["Total Orders", stats.orders, ShoppingBag, "gold"],
    ["Active Orders", stats.active, Clock3, "amber"],
    ["Completed Orders", stats.completed, CheckCircle2, "green"],
    ["Total Shirts", stats.shirts, Shirt, "blue"],
    ["Total Trousers", stats.trousers, ShoppingBag, "gold"],
    ["Total Payments", stats.paid, CreditCard, "green"],
    ["Pending Balance", stats.outstanding, CreditCard, "amber"],
  ];

  return (
    <div>
      <div className="page-heading"><div><h1>Dashboard</h1><p>Your Tailoring Workspace</p></div></div>
      {loading ? <div className="loading-state"><div className="spinner" />Loading dashboard...</div> : error ? <div className="alert error" role="alert">Dashboard data could not be loaded: {error}</div> : <>
        <div className="stats-grid">
          {cards.map(([label, value, Icon, tone]) => <div className="stat-card" key={label}><div className={`stat-icon ${tone}`}><Icon /></div><div><span>{label}</span><strong>{typeof value === "number" && label.includes("Payment") || label.includes("Balance") ? `₹${value.toLocaleString("en-IN")}` : value ?? 0}</strong></div></div>)}
        </div>
        <div className="quick-actions">
          <button className="quick-action" onClick={() => navigate("/customers/new")}><span><Plus /></span>Add Customer</button>
          <button className="quick-action" onClick={() => navigate("/orders/new")}><span><ShoppingBag /></span>New Order</button>
          <button className="quick-action" onClick={() => navigate("/customers")}><span><Search /></span>Search Customer</button>
          <button className="quick-action" onClick={() => navigate("/orders")}><span><CheckCircle2 /></span>View Orders</button>
        </div>
        <section className="panel">
          <div className="panel-heading"><div><h2>Recent Orders</h2><p>Latest activity across the workshop</p></div><button className="secondary-button" onClick={() => navigate("/orders")}>View All</button></div>
          {recent.length ? <div className="table-wrap"><table><thead><tr><th>Order Number</th><th>Customer Name</th><th>Phone Number</th><th>Garment Type</th><th>Order Date</th><th>Delivery Date</th><th>Total Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>{recent.map((order) => { const status = displayStatus(order.order_status); return <tr key={order.id}><td>{order.order_number || "—"}</td><td>{order.customers?.customer_name || "Unassigned"}</td><td>{order.customers?.phone_number || "—"}</td><td>{order.order_garments?.map((row) => row.garment_type).join(", ") || "—"}</td><td>{order.order_date || "—"}</td><td>{order.delivery_date || "—"}</td><td>₹{Number(order.total_amount || 0).toLocaleString("en-IN")}</td><td><span className={`status ${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span></td><td><button className="text-link" onClick={() => navigate(`/orders/${order.id}`)}>View</button></td></tr>; })}</tbody></table></div> : <div className="empty-state"><ShoppingBag /><h3>No recent orders</h3><p>Create your first order to see it here.</p></div>}
        </section>
      </>}
    </div>
  );
}