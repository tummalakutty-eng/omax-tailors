import { useState } from "react";
import { Delete, X } from "lucide-react";
import { decimalToFraction } from "../utils/measurementUtils";

export default function MeasurementKeyboard({ label, initialValue, onCancel, onDone }) {
  const [value, setValue] = useState(initialValue == null ? "" : String(initialValue));
  const [error, setError] = useState("");

  function add(text) {
    setError("");
    if (/^[0-9.]$/.test(text)) {
      if (text === "." && value.includes(".")) return;
      setValue((current) => {
        const next = text === "." && !current ? "0." : current + text;
        return next.slice(0, 12);
      });
    } else {
      setValue((current) => {
        const whole = current.split(".")[0] || "0";
        const fraction = { "1/4": ".25", "1/2": ".50", "3/4": ".75" }[text];
        return `${Number(whole)}${fraction}`;
      });
    }
  }

  const numeric = value === "" ? null : Number(value);
  const display = decimalToFraction(value);

  function finish() {
    if (value === "") {
      onDone(null);
      return;
    }
    if (!Number.isFinite(numeric) || numeric < 0 || Math.abs(numeric * 4 - Math.round(numeric * 4)) > 0.0000001) {
      setError("Enter a non-negative measurement in quarter-inch increments.");
      return;
    }
    onDone(numeric);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Enter ${label}`}>
      <div className="calculator">
        <div className="calculator-header"><div><span>Measurement</span><strong>{label}</strong></div><button onClick={onCancel} aria-label="Close"><X /></button></div>
        <div className="calculator-display"><strong>{display || "—"}</strong><span>{value ? "inches" : "Enter measurement"}</span></div>
        {error && <div className="alert error" role="alert">{error}</div>}
        <div className="calculator-grid">
          {["7","8","9","4","5","6","1","2","3","0","."].map((key) => <button key={key} onClick={() => add(key)}>{key === "." ? "Decimal" : key}</button>)}
          <button onClick={() => { setError(""); setValue((current) => current.slice(0, -1)); }}><Delete size={20} /></button>
          {["1/4","1/2","3/4"].map((key) => <button key={key} className="fraction" onClick={() => add(key)}>{key}</button>)}
        </div>
        <div className="calculator-actions">
          <button className="secondary-button" onClick={() => { setError(""); setValue(""); }}>Clear</button>
          <button className="secondary-button" onClick={onCancel}>Cancel</button>
          <button className="primary-button" onClick={finish}>Done</button>
        </div>
      </div>
    </div>
  );
}