import { ArrowRight, Scissors } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <main className="landing-page">
      <div className="landing-ornament landing-ornament-top" aria-hidden="true" />
      <div className="landing-ornament landing-ornament-bottom" aria-hidden="true" />
      <section className="landing-card">
        <div className="landing-logo">
          <div className="brand-mark landing-brand-mark"><Scissors size={25} /></div>
          <div><strong>OMAX</strong><span>TAILORS</span></div>
        </div>
        <div className="landing-divider"><span /></div>
        <p className="landing-since">SINCE 1993</p>
        <h1>33 Years of<br />Tailoring Excellence.</h1>
        <p className="landing-tagline">Traditional craftsmanship, thoughtfully brought into the modern age.</p>
        <button className="landing-cta" onClick={() => navigate("/dashboard")}>
          Enter Workspace <ArrowRight size={19} />
        </button>
        <p className="landing-footnote">CRAFTED WITH CARE · OMAX TAILORS</p>
      </section>
    </main>
  );
}