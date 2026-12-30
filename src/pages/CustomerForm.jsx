import { useState } from "react";
import { ArrowLeft, ArrowRight, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function CustomerForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "" });
  const [error, setError] = useState("");

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Enter the customer name.");
      return;
    }
    navigate("/orders/new", { state: { draftCustomer: { name: form.name.trim(), phone: form.phone.trim() } } });
  }

  return (
    <div className="omax-simple-flow">
      <button className="omax-back-link" type="button" onClick={() => navigate("/customers")}><ArrowLeft size={17} />Customers</button>
      <div className="omax-flow-heading">
        <span className="omax-step-label">STEP 1 OF 3</span>
        <h1>Add Customer</h1>
        <p>Enter basic customer information to continue.</p>
      </div>
      <form className="omax-simple-card" onSubmit={submit}>
        <div className="omax-form-icon"><UserRound /></div>
        {error && <div className="alert error" role="alert">{error}</div>}
        <label>Customer Name
          <input autoFocus value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Enter customer name" />
        </label>
        <label>Phone Number
          <input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="Enter phone number" />
        </label>
        <button className="primary-button omax-flow-next" type="submit">Add <ArrowRight size={18} /></button>
      </form>
    </div>
  );
}
