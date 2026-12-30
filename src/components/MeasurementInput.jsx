import { useState } from "react";
import MeasurementKeyboard from "./MeasurementKeyboard";
import { decimalToFraction } from "../utils/measurementUtils";

export default function MeasurementInput({ label, value, onChange, unit = "in" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <label className="measurement-input">
        <span>{label}</span>
        <button type="button" className="measurement-value" onClick={() => setOpen(true)}>
          <span>{value === null || value === undefined || value === "" ? "Enter measurement" : decimalToFraction(value)}</span>
          <b>{unit}</b>
        </button>
      </label>
      {open && <MeasurementKeyboard label={label} initialValue={value} onCancel={() => setOpen(false)} onDone={(next) => { onChange(next); setOpen(false); }} />}
    </>
  );
}