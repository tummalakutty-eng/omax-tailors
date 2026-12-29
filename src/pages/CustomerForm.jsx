import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { findCustomerByPhone, getCustomer, saveCustomer } from "../services/customerService";

export default function CustomerForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "" });
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(null);

  useEffect(() => {
    if (!id) return;
    getCustomer(id).then((customer) => {
      if (customer) setForm({ name: customer.customer_name || "", phone: customer.phone_number || "" });
      setLoading(false);
    }).catch((e) => { setError(e.message); setLoading(false); });
  }, [id]);

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (!id && form.phone) {
        const matches = await findCustomerByPhone(form.phone);
        if (matches.length) {
          setDuplicate(matches[0]);
          setSaving(false);
          return;
        }
      }
      const customer = await saveCustomer(form, id);
      navigate(`/customers/${customer.id}`, { replace: true });
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="loading-state"><div className="spinner" />Loading customer...</div>;
  return (
    <div>
      <div className="page-heading"><div><h1>{id ? "Edit Customer" : "Add Customer"}</h1><p>Customer profile and contact details</p></div></div>
      <form className="panel form-panel" onSubmit={submit}>
        {error && <div className="alert error">{error}</div>}
        {duplicate && <div className="alert warning">A customer with this phone number already exists: <strong>{duplicate.customer_name || "Unnamed customer"}</strong><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => navigate(`/customers/${duplicate.id}`)}>Use Existing</button><button type="button" className="secondary-button" onClick={() => setDuplicate(null)}>Choose Another Phone</button></div></div>}
        <div className="form-grid">
          <label>Customer Name<input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Enter customer name" /></label>
          <label>Phone Number<input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="Enter phone number" /></label>
        </div>
        <div className="form-actions"><button type="button" className="secondary-button" onClick={() => navigate(-1)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save Customer"}</button></div>
      </form>
    </div>
  );
}