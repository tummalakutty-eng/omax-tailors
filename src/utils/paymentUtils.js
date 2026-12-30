const currencyFormatters = new Map();

export function calculatePaymentSummary(totalAmount, payments = []) {
  const parsedInput = totalAmount == null || totalAmount === "" ? NaN : Number(totalAmount);
  const parsedTotal = Number.isFinite(parsedInput)
    ? Math.round((parsedInput + Number.EPSILON) * 100) / 100
    : NaN;
  const validTotal = Number.isFinite(parsedTotal);
  const paidInCents = payments.reduce((sum, payment) => {
    const amount = Number(payment.amount);
    return sum + (Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) : 0);
  }, 0);
  const totalPaid = paidInCents / 100;
  const remainingBalance = validTotal
    ? Math.round((parsedTotal - totalPaid + Number.EPSILON) * 100) / 100
    : null;

  let paymentStatus = "UNPAID";
  if (totalPaid > 0) {
    paymentStatus = validTotal && totalPaid < parsedTotal
      ? "PARTIALLY PAID"
      : "PAID";
  }

  return {
    totalAmount: validTotal ? parsedTotal : null,
    totalPaid,
    remainingBalance,
    paymentStatus,
  };
}

export function formatCurrency(value, minimumFractionDigits = 2) {
  if (value == null || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";

  if (!currencyFormatters.has(minimumFractionDigits)) {
    currencyFormatters.set(minimumFractionDigits, new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits,
      maximumFractionDigits: 2,
    }));
  }
  return currencyFormatters.get(minimumFractionDigits).format(amount);
}

export function getPaymentLimitError(amount, remainingBalance) {
  const availableBalance = Math.max(0, remainingBalance);
  return amount > availableBalance
    ? `Payment exceeds the remaining balance of ${formatCurrency(availableBalance, 0)}.`
    : null;
}
