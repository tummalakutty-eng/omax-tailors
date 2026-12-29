import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Search, Shirt, ShoppingBag } from "lucide-react";
import { listCustomers } from "../services/customerService";
import { createOrder } from "../services/orderService";
import ShirtMeasurements from "./ShirtMeasurements";
import PantMeasurements from "./PantMeasurements";

export default function ClothingSelection() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customer, setCustomer] = useState(null);
  const [garments, setGarments] = useState([]);
  const [shirt, setShirt] = useState({});
  const [pant, setPant] = useState({});
  const [order, setOrder] = useState({ orderDate: "", deliveryDate: "", notes: "", status: "Pending" });
  const [payment, setPayment] = useState({ totalPrice: "", advancePayment: "", paymentMethod: "", paymentNotes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function search(value) { setCustomerSearch(value); try { setCustomers(await listCustomers(value)); } catch (e) { setError(e.message); } }
  function toggleGarment(name) { setGarments((current) => current.includes(name) ? current.filter((x) => x !== name) : [...current, name]); }

  async function save() {
    setSaving(true); setError("");
    try {
      const saved = await createOrder({ customerId: customer?.id, garments, shirt, pant, ...order, ...payment });
      navigate(`/orders/${saved.id}`);
    } catch (e) { setError(e.message); }
    setSaving(false);
  }

  const steps = ["Customer","Garments","Measurements","Order","Payment","Review"];
  return (
    <div>
      <div className="page-heading"><div><h1>New Order</h1><p>Create a complete tailoring order</p></div></div>
      <div className="stepper">{steps.map((name,index) => <button key={name} className={step === index+1 ? "active" : step > index+1 ? "done" : ""} onClick={() => index+1 < step && setStep(index+1)}><span>{step > index+1 ? <Check size={14}/> : index+1}</span>{name}</button>)}</div>
      {error && <div className="alert error">{error}</div>}
      {step === 1 && <section className="panel"><h2>Select Customer</h2><div className="search-box"><Search /><input value={customerSearch} onChange={(e) => search(e.target.value)} placeholder="Search customer name or phone" /></div><div className="customer-options">{customers.map((row) => <button key={row.id} className={customer?.id === row.id ? "selected" : ""} onClick={() => setCustomer(row)}><span className="avatar small">{(row.name || row.customer_name || "C").charAt(0)}</span><span><strong>{row.name || row.customer_name || "Unnamed customer"}</strong><small>{row.phone || row.phone_number || "No phone"}</small></span>{customer?.id === row.id && <Check />}</button>)}</div><button className="secondary-button" onClick={() => navigate("/customers/new")}>Add New Customer</button></section>}
      {step === 2 && <section className="panel"><h2>Select Garments</h2><div className="garment-grid">{[{name:"Shirt",Icon:Shirt},{name:"Pant",Icon:ShoppingBag},{name:"Both",Icon:ShoppingBag}].map(({name,Icon}) => {const selected = name === "Both" ? garments.includes("Shirt") && garments.includes("Pant") : garments.includes(name); return <button key={name} className={`garment-card ${selected ? "selected" : ""}`} onClick={() => name === "Both" ? setGarments(["Shirt","Pant"]) : toggleGarment(name)}><Icon /><strong>{name === "Pant" ? "Pant / Trouser" : name}</strong><span>{name === "Both" ? "Shirt and trouser" : `Add ${name.toLowerCase()} to this order`}</span>{selected && <b><Check /></b>}</button>})}</div></section>}
      {step === 3 && <div className="panel">{garments.includes("Shirt") && <ShirtMeasurements value={shirt} onChange={setShirt} />}{garments.includes("Pant") && <PantMeasurements value={pant} onChange={setPant} />}{!garments.length && <div className="empty-state"><p>No garment selected.</p></div>}</div>}
      {step === 4 && <section className="panel form-panel"><h2>Order Information</h2><div className="form-grid"><label>Order Date<input type="date" value={order.orderDate} onChange={(e) => setOrder({...order,orderDate:e.target.value})}/></label><label>Delivery Date<input type="date" value={order.deliveryDate} onChange={(e) => setOrder({...order,deliveryDate:e.target.value})}/></label><label>Status<select value={order.status} onChange={(e) => setOrder({...order,status:e.target.value})}><option>Pending</option><option>In Progress</option><option>Completed</option><option>Delivered</option><option>Cancelled</option></select></label><label className="full-field">Order Notes<textarea value={order.notes} onChange={(e) => setOrder({...order,notes:e.target.value})}/></label></div></section>}
      {step === 5 && <section className="panel form-panel"><h2>Payment Information</h2><div className="form-grid"><label>Total Price<input type="number" min="0" value={payment.totalPrice} onChange={(e) => setPayment({...payment,totalPrice:e.target.value})}/></label><label>Advance Payment<input type="number" min="0" value={payment.advancePayment} onChange={(e) => setPayment({...payment,advancePayment:e.target.value})}/></label><label>Payment Method<select value={payment.paymentMethod} onChange={(e) => setPayment({...payment,paymentMethod:e.target.value})}><option value="">Select method</option><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Other</option></select></label><label className="full-field">Payment Notes<textarea value={payment.paymentNotes} onChange={(e) => setPayment({...payment,paymentNotes:e.target.value})}/></label></div></section>}
      {step === 6 && <section className="panel review"><h2>Review and Save</h2><div className="review-grid"><article><h3>Customer</h3><p>{customer ? (customer.name || customer.customer_name) : "Unassigned"}</p><p>{customer?.phone || customer?.phone_number || "No phone"}</p></article><article><h3>Garments</h3><p>{garments.join(" + ") || "None"}</p></article><article><h3>Order</h3><p>{order.orderDate || "No order date"} → {order.deliveryDate || "No delivery date"}</p><p>{order.status}</p></article><article><h3>Payment</h3><p>Total: ₹{payment.totalPrice || "0"}</p><p>Advance: ₹{payment.advancePayment || "0"}</p></article></div></section>}
      <div className="workflow-actions"><button className="secondary-button" disabled={step===1} onClick={() => setStep(step-1)}>Back</button>{step < 6 ? <button className="primary-button" onClick={() => setStep(step+1)}>Continue</button> : <button className="primary-button" disabled={saving} onClick={save}>{saving ? "Saving..." : "Save Order"}</button>}</div>
    </div>
  );
}