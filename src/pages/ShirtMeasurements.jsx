import MeasurementInput from "../components/MeasurementInput";

export default function ShirtMeasurements({ value = {}, onChange, radioGroup = "shirt", title = "Shirt Measurements" }) {
  const state = value;
  function set(key, next) { onChange?.({ ...state, [key]: next }); }
  const fields = [1, 2, 3, 4, 5, 6].map((number) => [`measurement_${number}`, `Measurement ${number}`]);
  return (
    <section className="measurement-card">
      <div className="measurement-card-heading"><h2>{title}</h2></div>
      <div className="measurement-grid">{fields.map(([key, label]) => <MeasurementInput key={key} label={label} value={state[key]} onChange={(next) => set(key, next)} />)}</div>
      <div className="options-grid">
        <div className="segmented-option"><span>Design</span><div>{["CROSS","PLAIN"].map((option) => <button type="button" key={option} className={state.design_type === option ? "active" : ""} onClick={() => set("design_type", state.design_type === option ? undefined : option)}>{option}</button>)}</div></div>
        <div className="segmented-option"><span>Inner Pocket</span><div>{["Yes","No"].map((option) => <button type="button" key={option} className={state.inner_pocket === option ? "active" : ""} onClick={() => set("inner_pocket", state.inner_pocket === option ? undefined : option)}>{option.toUpperCase()}</button>)}</div></div>
        <div className="segmented-option"><span>Sleeve</span><div>{["HALF","FULL"].map((option) => <button type="button" key={option} className={state.sleeve_type === option ? "active" : ""} onClick={() => set("sleeve_type", state.sleeve_type === option ? undefined : option)}>{option}</button>)}</div></div>
      </div>
    </section>
  );
}