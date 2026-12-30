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

async function fetchAllRows(table, columns) {
  const primaryKeyByTable = {
    orders: "order_id",
    order_garments: "garment_id",
    payments: "payment_id",
  };
  const rows = [];
  const pageSize = 1000;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(primaryKeyByTable[table], { ascending: true })
      .range(start, start + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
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
        const [customerResult, orders, garments, payments] = await Promise.all([
          supabase.from("customers").select("customer_id", { count: "exact", head: true }),
          fetchAllRows("orders", "order_id, order_date, order_status, total_amount"),
          fetchAllRows("order_garments", "garment_id, order_id, garment_type"),
          fetchAllRows("payments", "payment_id, order_id, amount, payment_date"),
        ]);
        if (customerResult.error) throw customerResult.error;
        setData({
          customers: customerResult.count || 0,
          orders,
          garments,
          payments,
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
  const inRange = (date) => {
    if (!date) return false;
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return false;
    const dateOnly = toDateInputValue(parsedDate);
    return (!from || dateOnly >= from) && (!to || dateOnly <= to);
  };
  const reportOrders = useMemo(() => data.orders.filter((order) => inRange(order.order_date)), [data.orders, from, to]);
  const reportOrderIds = new Set(reportOrders.map((order) => order.order_id));
  const reportGarments = data.garments.filter((garment) => reportOrderIds.has(garment.order_id));
  const reportPayments = data.payments.filter((payment) => inRange(payment.payment_date));
  const paymentsForReportOrders = data.payments.filter((payment) => reportOrderIds.has(payment.order_id));
  const paidByOrder = paymentsForReportOrders.reduce((totals, payment) => {
    totals.set(payment.order_id, (totals.get(payment.order_id) || 0) + Number(payment.amount || 0));
    return totals;
  }, new Map());
  const revenue = reportPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const outstanding = reportOrders.reduce((sum, order) =>
    sum + Math.max(0, Number(order.total_amount || 0) - (paidByOrder.get(order.order_id) || 0)), 0
  );
  const completed = reportOrders.filter((order) => ["COMPLETED", "DELIVERED"].includes(order.order_status)).length;
  const pending = reportOrders.filter((order) => ["PENDING", "IN_PROGRESS"].includes(order.order_status)).length;
  const cards = [
    ["Total Customers", data.customers],
    ["Orders in Range", reportOrders.length],
    ["Shirt Garments", reportGarments.filter((row) => row.garment_type === "SHIRT").length],
    ["Pant Garments", reportGarments.filter((row) => row.garment_type === "PANT").length],
    ["Revenue", `₹${revenue.toLocaleString("en-IN")}`],
    ["Outstanding Balance", `₹${outstanding.toLocaleString("en-IN")}`],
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
