import MeasurementInput from "../components/MeasurementInput";

export default function PantMeasurements({ value = {}, onChange }) {
  const state = value;
  function set(key, next) { onChange?.({ ...state, [key]: next }); }
  return (
    <section className="measurement-section">
      <div className="panel-heading"><div><h2>Trouser Measurements</h2><p>Enter only the values you have measured</p></div></div>
      <div className="measurement-grid">{[1,2,3,4,5,6].map((n) => <MeasurementInput key={n} label={`Measurement ${n}`} value={state[`measurement_${n}`]} onChange={(next) => set(`measurement_${n}`, next)} />)}</div>
      <div className="options-grid">
        <fieldset><legend>Inner Pocket</legend>{["Yes","No"].map((option) => <label className="choice" key={option}><input type="radio" name="pant-pocket" checked={state.inner_pocket === option} onChange={() => set("inner_pocket", option)} /><span>{option}</span></label>)}</fieldset>
        <fieldset><legend>Pocket Position</legend>{["FRONT","SIDE"].map((option) => <label className="choice" key={option}><input type="radio" name="pant-position" checked={state.pocket_position === option} onChange={() => set("pocket_position", option)} /><span>{option}</span></label>)}</fieldset>
      </div>
    </section>
  );
}