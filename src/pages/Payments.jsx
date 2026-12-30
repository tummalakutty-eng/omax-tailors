import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../services/supabase";
import { calculatePaymentSummary, formatCurrency, getPaymentLimitError } from "../utils/paymentUtils";

const paymentMethods = [
  ["CASH", "Cash"],
  ["UPI", "UPI"],
  ["CARD", "Card"],
  ["BANK_TRANSFER", "Bank Transfer"],
  ["OTHER", "Other"],
];

async function fetchAllRows(table, columns, orderColumn) {
  const rows = [];
  const pageSize = 1000;
  for (let start = 0; ; start += pageSize) {
    let query = supabase.from(table).select(columns);
    if (orderColumn) {
      query = query
        .order(orderColumn, { ascending: false })
        .order(table === "orders" ? "order_id" : "payment_id", { ascending: true });
    }
    const { data, error } = await query.range(start, start + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

async function fetchSelectedOrderSummary(selectedOrderId) {
  const [orderResult, paymentResult] = await Promise.all([
    supabase
      .from("orders")
      .select("order_id, total_amount")
      .eq("order_id", selectedOrderId)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("payment_id, order_id, amount, payment_method, payment_date, notes")
      .eq("order_id", selectedOrderId)
      .order("payment_date", { ascending: false }),
  ]);
  if (orderResult.error) throw orderResult.error;
  if (paymentResult.error) throw paymentResult.error;
  if (!orderResult.data) throw new Error("The selected order could not be found.");

  return {
    orderId: selectedOrderId,
    payments: paymentResult.data || [],
    ...calculatePaymentSummary(orderResult.data.total_amount, paymentResult.data || []),
  };
}

export default function Payments() {
  const [searchParams] = useSearchParams();
  const requestedOrderId = searchParams.get("orderId") || "";
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [orderId, setOrderId] = useState(requestedOrderId);
  const [selectedSummary, setSelectedSummary] = useState(null);
  const [selectedOrderLoading, setSelectedOrderLoading] = useState(false);
  const [form, setForm] = useState({ amount: "", method: "", date: "", notes: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const selectedOrderRequest = useRef(0);

  async function load(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const [orderRows, paymentRows] = await Promise.all([
        fetchAllRows("orders", "order_id, order_number, total_amount, order_date, customers(customer_name)", "order_date"),
        fetchAllRows("payments", "payment_id, order_id, amount, payment_method, payment_date, notes", "payment_date"),
      ]);
      setOrders(orderRows);
      setPayments(paymentRows);
      return true;
    } catch (loadError) {
      setError(loadError.message || "Unable to load payment data.");
      return false;
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (requestedOrderId) refreshSelectedOrder(requestedOrderId);
  }, []);

  async function refreshSelectedOrder(selectedOrderId) {
    const requestId = ++selectedOrderRequest.current;
    if (!selectedOrderId) {
      setSelectedSummary(null);
      setSelectedOrderLoading(false);
      return true;
    }

    setSelectedOrderLoading(true);
    try {
      const summary = await fetchSelectedOrderSummary(selectedOrderId);
      if (requestId === selectedOrderRequest.current) setSelectedSummary(summary);
      return true;
    } catch (loadError) {
      if (requestId === selectedOrderRequest.current) {
        setSelectedSummary(null);
        setError(loadError.message || "Unable to load the selected order's payment balance.");
      }
      return false;
    } finally {
      if (requestId === selectedOrderRequest.current) setSelectedOrderLoading(false);
    }
  }

  function selectOrder(selectedOrderId) {
    setOrderId(selectedOrderId);
    setError("");
    setSuccess("");
    setForm((current) => ({ ...current, amount: "" }));
    setSelectedSummary(null);
    refreshSelectedOrder(selectedOrderId);
  }

  async function submit(event) {
    event.preventDefault();
    if (savingRef.current) return;
    setError("");
    setSuccess("");

    const selectedOrderId = orderId;
    const amount = Number(form.amount);
    if (!selectedOrderId) { setError("Select an order."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setError("Enter a valid positive payment amount."); return; }
    if (!paymentMethods.some(([value]) => value === form.method)) { setError("Select a valid payment method."); return; }

    savingRef.current = true;
    setSaving(true);
    try {
      const currentSummary = await fetchSelectedOrderSummary(selectedOrderId);
      setSelectedSummary(currentSummary);
      if (currentSummary.totalAmount == null || currentSummary.remainingBalance == null) {
        throw new Error("The selected order does not have a valid total amount.");
      }

      const limitError = getPaymentLimitError(amount, currentSummary.remainingBalance);
      if (limitError) {
        setError(limitError);
        return;
      }

      const { error: saveError } = await supabase.from("payments").insert({
        order_id: selectedOrderId,
        amount,
        payment_method: form.method,
        payment_date: form.date || null,
        notes: form.notes.trim() || null,
      }).select("payment_id").single();
      if (saveError) throw saveError;
      setSuccess("Payment saved.");
      setForm({ amount: "", method: "", date: "", notes: "" });
      const [businessRefresh, orderRefresh] = await Promise.all([
        load(false),
        refreshSelectedOrder(selectedOrderId),
      ]);
      if (!businessRefresh || !orderRefresh) {
        setSuccess("Payment saved, but some totals could not be refreshed.");
      }
    } catch (saveError) {
      setError(saveError.message || "Unable to save payment.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const totalOrder = orders.reduce((sum, row) => sum + Number(row.total_amount || 0), 0);
  const totalPaid = payments.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const paidByOrder = payments.reduce((totals, payment) => {
    totals.set(payment.order_id, (totals.get(payment.order_id) || 0) + Number(payment.amount || 0));
    return totals;
  }, new Map());
  const outstanding = orders.reduce((sum, order) =>
    sum + Math.max(0, Number(order.total_amount || 0) - (paidByOrder.get(order.order_id) || 0)), 0
  );

  if (loading) return <div className="loading-state"><div className="spinner" />Loading payments...</div>;
  return (
    <div>
      <div className="page-heading"><div><h1>Payments</h1><p>Track advances and outstanding balances</p></div></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      {success && <div className="alert success" role="status">{success}</div>}
      <div className="stats-grid payment-stats">
        <div className="stat-card"><div><span>Overall Total Order Amount</span><strong>{formatCurrency(totalOrder)}</strong><small>Across all orders</small></div></div>
        <div className="stat-card"><div><span>Overall Total Paid</span><strong>{formatCurrency(totalPaid)}</strong><small>Across all recorded payments</small></div></div>
        <div className="stat-card"><div><span>Overall Remaining Balance</span><strong>{formatCurrency(outstanding)}</strong><small>Across all orders</small></div></div>
      </div>
      <section className="panel form-panel">
        <h2>Record Payment</h2>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label>Order<select required disabled={saving} value={orderId} onChange={(event) => selectOrder(event.target.value)}><option value="">Select an order</option>{orders.map((row) => <option key={row.order_id} value={row.order_id}>{row.order_number ?? `#${String(row.order_id).slice(0, 8)}`} - {row.customers?.customer_name || "Unassigned"}</option>)}</select></label>
            {orderId && <div className="selected-order-summary full-field" aria-live="polite">
              {selectedOrderLoading && <p className="muted">Loading selected order balance...</p>}
              {!selectedOrderLoading && selectedSummary?.orderId === orderId && <>
                <div><span>Total Order Amount</span><strong>{formatCurrency(selectedSummary.totalAmount)}</strong></div>
                <div><span>Total Paid</span><strong>{formatCurrency(selectedSummary.totalPaid)}</strong></div>
                <div><span>Remaining Balance</span><strong>{formatCurrency(selectedSummary.remainingBalance)}</strong></div>
              </>}
            </div>}
            <label>Amount<input type="number" min="0.01" step="0.01" required disabled={saving || selectedOrderLoading || !selectedSummary || selectedSummary.orderId !== orderId} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
              {orderId && <small className="available-balance">Remaining balance: {selectedSummary?.orderId === orderId ? formatCurrency(selectedSummary.remainingBalance) : "Loading..."}</small>}
            </label>
            <label>Payment Method<select required disabled={saving} value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option value="">Select method</option>{paymentMethods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Payment Date<input type="date" disabled={saving} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
            <label className="full-field">Notes<textarea disabled={saving} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
          </div>
          <div className="form-actions"><button className="primary-button" disabled={saving || !orderId || selectedOrderLoading || selectedSummary?.orderId !== orderId}>{saving ? "Saving..." : "Save Payment"}</button></div>
        </form>
      </section>
      <section className="panel">
        <div className="panel-heading"><h2>Payment History</h2></div>
        {payments.length
          ? <div className="table-wrap"><table><thead><tr><th>Payment Date</th><th>Order</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody>{payments.map((row) => <tr key={row.payment_id}><td>{row.payment_date ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(row.payment_date)) : "—"}</td><td>#{String(row.order_id).slice(0, 8)}</td><td>{formatCurrency(row.amount)}</td><td>{row.payment_method || "—"}</td><td>{row.notes || "—"}</td></tr>)}</tbody></table></div>
          : <div className="empty-state"><p>No payments recorded.</p></div>}
      </section>
    </div>
  );
}
