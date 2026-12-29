import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Search, UserRound } from "lucide-react";
import { getCustomer, listCustomers } from "../services/customerService";
import { supabase } from "../services/supabase";

export default function CustomerHistory() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [measurements, setMeasurements] = useState([]);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Measurements");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (id) {
          const row = await getCustomer(id);
          setCustomer(row);
          const { data: orderRows, error: orderError } = await supabase
            .from("orders")
            .select("*, order_garments(*, shirt_measurements(*), pant_measurements(*)), payments(*)")
            .eq("customer_id", id)
            .order("order_date", { ascending: false });
          if (orderError) throw orderError;
          const customerOrders = orderRows || [];
          setOrders(customerOrders);
          setMeasurements(customerOrders.flatMap((order) => (order.order_garments || []).flatMap((garment) => {
            const records = garment.garment_type === "SHIRT" ? garment.shirt_measurements : garment.pant_measurements;
            return (records || []).map((measurement) => ({
              ...measurement,
              garment: garment.garment_type === "SHIRT" ? "Shirt" : "Pant",
              order_number: order.order_number,
              measurement_date: order.order_date,
            }));
          })));
          setPayments(customerOrders.flatMap((order) => order.payments || []));
        } else {
          setCustomers(await listCustomers(search));
        }
      } catch (e) { setError(e.message); }
      setLoading(false);
    }
    load();
  }, [id, search]);

  if (loading) return <div className="loading-state"><div className="spinner" />Loading...</div>;
  if (error) return <div className="alert error">{error}</div>;

  if (!id) return (
    <div>
      <div className="page-heading"><div><h1>Customers</h1><p>Manage customer profiles and measurements</p></div><button className="primary-button" onClick={() => navigate("/customers/new")}><Plus />Add Customer</button></div>
      <section className="panel">
        <div className="search-row"><div className="search-box"><Search /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or phone" /></div></div>
        {customers.length ? <div className="table-wrap"><table><thead><tr><th>Customer Name</th><th>Phone Number</th><th>Total Orders</th><th>Last Order Date</th><th>Actions</th></tr></thead><tbody>{customers.map((row) => <tr key={row.id}><td><button className="customer-link" onClick={() => navigate(`/customers/${row.id}`)}><span className="avatar small">{(row.customer_name || "C").charAt(0).toUpperCase()}</span>{row.customer_name || "Unnamed customer"}</button></td><td>{row.phone_number || "—"}</td><td>{row.total_orders ?? "—"}</td><td>{row.last_order_date || "—"}</td><td><button className="text-link" onClick={() => navigate(`/customers/${row.id}/edit`)}>Edit</button></td></tr>)}</tbody></table></div> : <div className="empty-state"><UserRound /><h3>No customers found</h3><p>Add a customer or try a different search.</p></div>}
      </section>
    </div>
  );

  return (
    <div>
      <div className="page-heading"><div><h1>{customer?.customer_name || "Unnamed customer"}</h1><p>Customer profile and order history</p></div><div className="heading-actions"><button className="secondary-button" onClick={() => navigate(`/customers/${id}/edit`)}>Edit Customer</button><button className="primary-button" onClick={() => navigate("/orders/new")}><Plus />New Order</button></div></div>
      <div className="customer-summary"><div className="avatar large">{(customer?.customer_name || "C").charAt(0).toUpperCase()}</div><div><span>Phone Number</span><strong>{customer?.phone_number || "—"}</strong></div><div><span>Customer Since</span><strong>{customer?.created_at ? new Date(customer.created_at).toLocaleDateString() : "—"}</strong></div><div><span>Total Orders</span><strong>{orders.length}</strong></div></div>
      <div className="tabs">{["Measurements","Orders","Payments"].map((name) => <button key={name} className={tab === name ? "active" : ""} onClick={() => setTab(name)}>{name}</button>)}</div>
      <section className="panel">
        {tab === "Measurements" && (measurements.length ? <div className="measurement-history">{measurements.map((row, index) => <article key={row.id || index}><h3>{row.garment} Measurements · Order {row.order_number || "—"}</h3><p className="muted">Measured: {row.measurement_date || "—"}</p><div className="mini-grid">{[1,2,3,4,5,6].map((n) => <div key={n}><span>Measurement {n}</span><strong>{row[`measurement_${n}`] ?? "—"}{row[`measurement_${n}`] != null ? " in" : ""}</strong></div>)}</div></article>)}</div> : <div className="empty-state"><p>No saved measurements for this customer.</p></div>)}
        {tab === "Orders" && (orders.length ? <div className="table-wrap"><table><thead><tr><th>Order Number</th><th>Order Date</th><th>Delivery Date</th><th>Garments</th><th>Status</th><th>Total</th></tr></thead><tbody>{orders.map((row) => <tr key={row.id}><td><button className="text-link" onClick={() => navigate(`/orders/${row.id}`)}>{row.order_number || `#${row.id}`}</button></td><td>{row.order_date || "—"}</td><td>{row.delivery_date || "—"}</td><td>{row.order_garments?.map((x) => x.garment_type).join(", ") || "—"}</td><td>{row.order_status || "PENDING"}</td><td>₹{Number(row.total_amount || 0).toLocaleString("en-IN")}</td></tr>)}</tbody></table></div> : <div className="empty-state"><p>No orders found.</p></div>)}
        {tab === "Payments" && (payments.length ? <div className="table-wrap"><table><thead><tr><th>Payment Date</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody>{payments.map((row) => <tr key={row.id}><td>{row.payment_date || "—"}</td><td>₹{Number(row.amount || 0).toLocaleString("en-IN")}</td><td>{row.payment_method || "—"}</td><td>{row.notes || "—"}</td></tr>)}</tbody></table></div> : <div className="empty-state"><p>No payment history found.</p></div>)}
      </section>
    </div>
  );
}