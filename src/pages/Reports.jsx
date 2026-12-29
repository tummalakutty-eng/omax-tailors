import { useEffect, useMemo, useState } from "react";
import { supabase } from "../services/supabase";

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function rangeStart(range, today) {
  const start = new Date(today);
  if (range === "Today") return toDateInputValue(start);
  if (range === "This Week") {
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
  } else if (range === "This Month") {
    start.setDate(1);
  }
  return toDateInputValue(start);
}

export default function Reports() {
  const [range, setRange] = useState("This Month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState({ customers: 0, orders: [], garments: [], payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [customerResult, orderResult, garmentResult, paymentResult] = await Promise.all([
          supabase.from("customers").select("id", { count: "exact", head: true }),
          supabase.from("orders").select("id, order_date, order_status, total_amount"),
          supabase.from("order_garments").select("order_id, garment_type"),
          supabase.from("payments").select("order_id, amount, payment_date"),
        ]);
        const failed = [customerResult.error, orderResult.error, garmentResult.error, paymentResult.error].find(Boolean);
        if (failed) throw failed;
        setData({
          customers: customerResult.count || 0,
          orders: orderResult.data || [],
          garments: garmentResult.data || [],
          payments: paymentResult.data || [],
        });
      } catch (loadError) {
        setError(loadError.message || "Unable to load report data.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const today = toDateInputValue(new Date());
  const from = range === "Custom Date Range" ? customFrom : rangeStart(range, new Date());
  const to = range === "Custom Date Range" ? customTo : today;
  const inRange = (date) => Boolean(date && (!from || date >= from) && (!to || date <= to));
  const reportOrders = useMemo(() => data.orders.filter((order) => inRange(order.order_date)), [data.orders, from, to]);
  const reportOrderIds = new Set(reportOrders.map((order) => order.id));
  const reportGarments = data.garments.filter((garment) => reportOrderIds.has(garment.order_id));
  const reportPayments = data.payments.filter((payment) => inRange(payment.payment_date));
  const revenue = reportPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const total = reportOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const completed = reportOrders.filter((order) => ["COMPLETED", "DELIVERED"].includes(order.order_status)).length;
  const pending = reportOrders.filter((order) => ["PENDING", "IN_PROGRESS"].includes(order.order_status)).length;
  const cards = [
    ["Total Customers", data.customers],
    ["Total Orders", reportOrders.length],
    ["Monthly Orders", data.orders.filter((order) => inRange(order.order_date)).length],
    ["Shirt Orders", reportGarments.filter((row) => row.garment_type === "SHIRT").length],
    ["Trouser Orders", reportGarments.filter((row) => row.garment_type === "PANT").length],
    ["Revenue", `₹${revenue.toLocaleString("en-IN")}`],
    ["Outstanding Balance", `₹${(total - revenue).toLocaleString("en-IN")}`],
    ["Completed Orders", completed],
    ["Pending Orders", pending],
  ];

  if (loading) return <div className="loading-state"><div className="spinner" />Loading reports...</div>;
  if (error) return <div><div className="page-heading"><div><h1>Reports</h1><p>Performance and business overview</p></div></div><div className="alert error" role="alert">Report data could not be loaded: {error}</div></div>;

  return (
    <div>
      <div className="page-heading">
        <div><h1>Reports</h1><p>Performance and business overview</p></div>
        <select value={range} onChange={(event) => setRange(event.target.value)}>
          {["Today", "This Week", "This Month", "Custom Date Range"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {range === "Custom Date Range" && (
        <div className="filter-row report-date-filter">
          <label>From<input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /></label>
          <label>To<input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} /></label>
        </div>
      )}
      <div className="stats-grid reports-grid">
        {cards.map(([label, value]) => <div className="stat-card" key={label}><div><span>{label}</span><strong>{value}</strong></div></div>)}
      </div>
      <section className="panel">
        <h2>Order Status Overview</h2>
        <div className="bar-chart">
          {[
            ["Pending", "PENDING"],
            ["In Progress", "IN_PROGRESS"],
            ["Completed", "COMPLETED"],
            ["Delivered", "DELIVERED"],
            ["Cancelled", "CANCELLED"],
          ].map(([label, value]) => {
            const count = reportOrders.filter((order) => order.order_status === value).length;
            return <div className="bar-row" key={value}><span>{label}</span><div><b style={{ width: `${reportOrders.length ? count / reportOrders.length * 100 : 0}%` }} /></div><strong>{count}</strong></div>;
          })}
        </div>
      </section>
    </div>
  );
}
