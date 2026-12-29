export function fractionToDecimal(value) {
  if (value === "" || value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.includes(" ")) {
    const [whole, fraction] = text.split(" ");
    const fractionValue = fraction === "1/4" ? 0.25 : fraction === "1/2" ? 0.5 : fraction === "3/4" ? 0.75 : 0;
    return Number(whole) + fractionValue;
  }
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function decimalToFraction(value) {
  if (value === "" || value == null) return "";
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return "";
  const whole = Math.floor(number);
  const fraction = Math.round((number - whole) * 100) / 100;
  const quarter = Math.abs(fraction - 0.25) < 0.01 ? "1/4"
    : Math.abs(fraction - 0.5) < 0.01 ? "1/2"
    : Math.abs(fraction - 0.75) < 0.01 ? "3/4" : "";
  if (!quarter) return String(whole === number ? whole : number);
  return `${whole}${whole ? " " : ""}${quarter}`;
}