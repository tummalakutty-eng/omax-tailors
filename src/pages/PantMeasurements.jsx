import MeasurementInput from "../components/MeasurementInput";

export default function PantMeasurements({ value = {}, onChange, radioGroup = "pant", title = "Pant Measurements" }) {
  const state = value;
  function set(key, next) { onChange?.({ ...state, [key]: next }); }
  const fields = [1, 2, 3, 4, 5, 6].map((number) => [`measurement_${number}`, `Measurement ${number}`]);
  return (
    <section className="measurement-card">
      <div className="measurement-card-heading"><h2>{title}</h2></div>
      <div className="measurement-grid">{fields.map(([key, label]) => <MeasurementInput key={key} label={label} value={state[key]} onChange={(next) => set(key, next)} />)}</div>
      <div className="options-grid">
        <div className="segmented-option"><span>Inner Pocket</span><div>{["Yes","No"].map((option) => <button type="button" key={option} className={state.inner_pocket === option ? "active" : ""} onClick={() => set("inner_pocket", state.inner_pocket === option ? undefined : option)}>{option.toUpperCase()}</button>)}</div></div>
        <div className="segmented-option"><span>Pocket Position</span><div>{["FRONT","SIDE"].map((option) => <button type="button" key={option} className={state.pocket_position === option ? "active" : ""} onClick={() => set("pocket_position", state.pocket_position === option ? undefined : option)}>{option}</button>)}</div></div>
      </div>
    </section>
  );
}