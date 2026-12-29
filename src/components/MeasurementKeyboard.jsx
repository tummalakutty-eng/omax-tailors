import { useState } from "react";
import { Delete, X } from "lucide-react";
import { decimalToFraction } from "../utils/measurementUtils";

export default function MeasurementKeyboard({ label, initialValue, onCancel, onDone }) {
  const [value, setValue] = useState(initialValue == null ? "" : String(initialValue));

  function add(text) {
    if (/^[0-9.]$/.test(text)) {
      if (text === "." && value.includes(".")) return;
      setValue((current) => (current + text).slice(0, 12));
    } else {
      setValue((current) => {
        const whole = current.match(/^\d+/)?.[0] || "0";
        const fractions = { "1/4": ".25", "1/2": ".50", "3/4": ".75" };
        if (whole === "0" && !current) return text === "1/4" ? "0.25" : text === "1/2" ? "0.50" : "0.75";
        const base = String(Number(String(whole)));
        return base + fractions[text];
      });
    }
  }

  const numeric = Number(value);
  const display = decimalToFraction(value);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Enter ${label}`}>
      <div className="calculator">
        <div className="calculator-header"><div><span>Measurement</span><strong>{label}</strong></div><button onClick={onCancel} aria-label="Close"><X /></button></div>
        <div className="calculator-display"><strong>{display || "0"}</strong><span>{value ? "inches" : "Enter measurement"}</span></div>
        <div className="calculator-grid">
          {["7","8","9","4","5","6","1","2","3","0","."].map((key) => <button key={key} onClick={() => add(key)}>{key === "." ? "Decimal" : key}</button>)}
          <button onClick={() => setValue((current) => current.slice(0, -1))}><Delete size={20} /></button>
          {["1/4","1/2","3/4"].map((key) => <button key={key} className="fraction" onClick={() => add(key)}>{key}</button>)}
        </div>
        <div className="calculator-actions">
          <button className="secondary-button" onClick={() => setValue("")}>Clear</button>
          <button className="secondary-button" onClick={onCancel}>Cancel</button>
          <button className="primary-button" onClick={() => onDone(value === "" ? null : (Number.isFinite(numeric) && numeric >= 0 ? Number(value) : null))}>Done</button>
        </div>
      </div>
    </div>
  );
}