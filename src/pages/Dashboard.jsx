import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Shirt, Users } from "lucide-react";
import { supabase } from "../services/supabase";

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ customers: 0, shirts: 0, pants: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error: statisticsError } = await supabase.rpc("get_dashboard_statistics");
        if (statisticsError) throw statisticsError;
        const statistics = Array.isArray(data) ? data[0] : data;
        if (active) setStats({
          customers: Number(statistics?.total_customers || 0),
          shirts: Number(statistics?.total_shirt_quantity || 0),
          pants: Number(statistics?.total_pant_quantity || 0),
        });
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load dashboard data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const cards = [
    { label: "Total Customers", value: stats.customers, icon: Users },
    { label: "Shirt Orders", value: stats.shirts, icon: Shirt },
    { label: "Pant Orders", value: stats.pants, icon: Users },
  ];

  return (
    <div className="omax-dashboard">
      <div className="page-heading">
        <div><h1>Dashboard</h1><p>OMAX Tailors business overview</p></div>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      {loading ? <div className="loading-state"><div className="spinner" />Loading dashboard...</div> : (
        <>
          <div className="omax-stat-grid">
            {cards.map(({ label, value, icon: Icon }) => (
              <section className="omax-stat-card" key={label}>
                <div className="omax-stat-icon"><Icon size={22} /></div>
                <div><span>{label}</span><strong>{value}</strong></div>
              </section>
            ))}
          </div>
          <div className="omax-dashboard-actions">
            <button onClick={() => navigate("/customers/new")}><Plus /><span><strong>Add Customer</strong><small>Create customer and measurements</small></span></button>
            <button onClick={() => navigate("/customers?focus=search")}><Search /><span><strong>Search Customer</strong><small>Find by name or phone number</small></span></button>
          </div>
        </>
      )}
    </div>
  );
}
