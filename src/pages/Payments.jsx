import { useEffect, useState } from "react";
import { supabase } from "../services/supabase";

export default function Payments() {
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [orderId, setOrderId] = useState("");
  const [form, setForm] = useState({ amount: "", method: "", date: "", notes: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [orderResult, paymentResult] = await Promise.all([
        supabase.from("orders").select("id, order_number, total_amount, customers(customer_name)").order("created_at", { ascending: false }),
        supabase.from("payments").select("*").order("payment_date", { ascending: false }),
      ]);
      const failed = orderResult.error || paymentResult.error;
      if (failed) throw failed;
      setOrders(orderResult.data || []);
      setPayments(paymentResult.data || []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load payment data.");
      setOrders([]);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function submit(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const amount = Number(form.amount);
    if (!orderId) { setError("Select an order."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setError("Enter a valid positive payment amount."); return; }
    const order = orders.find((row) => row.id === orderId);
    const alreadyPaid = payments.filter((row) => row.order_id === orderId).reduce((sum,row) => sum + Number(row.amount || 0),0);
    if (order?.total_amount != null && alreadyPaid + amount > Number(order.total_amount)) {
      if (!window.confirm("This payment exceeds the order total. Save it anyway?")) return;
    }
    const { error: saveError } = await supabase.from("payments").insert({
      order_id: orderId,
      amount,
      payment_method: form.method ? form.method.toUpperCase().replaceAll(" ", "_") : null,
      payment_date: form.date || null,
      notes: form.notes || null,
    });
    if (saveError) setError(saveError.message);
    else { setSuccess("Payment saved."); setForm({ amount:"",method:"",date:"",notes:"" }); await load(); }
  }

  const totalOrder = orders.reduce((sum,row) => sum + Number(row.total_amount || 0),0);
  const totalPaid = payments.reduce((sum,row) => sum + Number(row.amount || 0),0);
  if (loading) return <div className="loading-state"><div className="spinner" />Loading payments...</div>;
  if (error) return <div><div className="page-heading"><div><h1>Payments</h1><p>Track advances and outstanding balances</p></div></div><div className="alert error" role="alert">Payment data could not be loaded: {error}</div></div>;
  return (
    <div>
      <div className="page-heading"><div><h1>Payments</h1><p>Track advances and outstanding balances</p></div></div>
      {success && <div className="alert success">{success}</div>}
      <div className="stats-grid payment-stats"><div className="stat-card"><div><span>Total Order Amount</span><strong>₹{totalOrder.toLocaleString("en-IN")}</strong></div></div><div className="stat-card"><div><span>Total Paid</span><strong>₹{totalPaid.toLocaleString("en-IN")}</strong></div></div><div className="stat-card"><div><span>Remaining Balance</span><strong>₹{(totalOrder-totalPaid).toLocaleString("en-IN")}</strong></div></div></div>
      <section className="panel form-panel"><h2>Record Payment</h2><form onSubmit={submit}><div className="form-grid"><label>Order<select value={orderId} onChange={(e) => setOrderId(e.target.value)}><option value="">Select an order</option>{orders.map((row) => <option key={row.id} value={row.id}>{row.order_number || `#${row.id}`} - {row.customers?.customer_name || "Unassigned"}</option>)}</select></label><label>Amount<input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({...form,amount:e.target.value})}/></label><label>Payment Method<select value={form.method} onChange={(e) => setForm({...form,method:e.target.value})}><option value="">Select method</option><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Other</option></select></label><label>Payment Date<input type="date" value={form.date} onChange={(e) => setForm({...form,date:e.target.value})}/></label><label className="full-field">Notes<textarea value={form.notes} onChange={(e) => setForm({...form,notes:e.target.value})}/></label></div><div className="form-actions"><button className="primary-button">Save Payment</button></div></form></section>
      <section className="panel"><div className="panel-heading"><h2>Payment History</h2></div>{payments.length ? <div className="table-wrap"><table><thead><tr><th>Payment Date</th><th>Order</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody>{payments.map((row) => <tr key={row.id}><td>{row.payment_date || "—"}</td><td>#{String(row.order_id).slice(0,8)}</td><td>₹{Number(row.amount || 0).toLocaleString("en-IN")}</td><td>{row.payment_method || "—"}</td><td>{row.notes || "—"}</td></tr>)}</tbody></table></div> : <div className="empty-state"><p>No payments recorded.</p></div>}</section>
    </div>
  );
}
