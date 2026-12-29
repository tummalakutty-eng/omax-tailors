export default function Settings() {
  return (
    <div>
      <div className="page-heading"><div><h1>Settings</h1><p>Business identity and application information</p></div></div>
      <section className="panel settings-list">
        <h2>Business Profile</h2>
        <div><span>Business Name</span><strong>OMAX TAILORS</strong></div>
        <div><span>Since</span><strong>1993</strong></div>
        <div><span>Tagline</span><strong>33 Years of Tailoring Excellence</strong></div>
        <div><span>Measurement Unit</span><strong>Inches</strong></div>
      </section>
      <section className="panel">
        <h2>Workspace</h2>
        <p className="muted">Customer and order data access is controlled by the existing Supabase security policies.</p>
      </section>
    </div>
  );
}
