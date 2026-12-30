import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <main className="omax-landing">
      <header className="omax-landing-header">
        <img src="/omax-logo.jpeg" alt="OMAX Tailors" />
        <div className="omax-established">EST. 1993</div>
      </header>

      <section className="omax-landing-hero">
        <div className="omax-hero-copy">
          <p className="omax-eyebrow">OMAX TAILORS · ESTABLISHED 1993</p>
          <h1>ఖచ్చితమైన టైలరింగ్‌కు<br />నమ్మకమైన పేరు.</h1>
          <p className="omax-telugu-description">
            1993 నుంచి నాణ్యమైన కుట్టుపని. వ్యక్తిగత కొలతలు, ఖచ్చితత్వం మరియు 33 ఏళ్ల అనుభవంతో
            ప్రతి బట్టకు ప్రత్యేకమైన ఫిట్ అందించడం మా వృత్తి.
          </p>
          <div className="omax-experience"><strong>33</strong><span>YEARS OF<br />TAILORING EXPERIENCE</span></div>
          <button className="omax-start-button" onClick={() => navigate("/dashboard")}>
            Start <ArrowRight size={19} />
          </button>
        </div>
        <div className="omax-hero-visual">
          <img src="/omax-logo.jpeg" alt="OMAX Tailors logo" />
          <div className="omax-visual-rule" />
          <p>PRECISION IN EVERY STITCH</p>
        </div>
      </section>
    </main>
  );
}
