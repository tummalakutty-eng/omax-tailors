import { supabase } from "./supabase";

const statusLabels = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

function toDatabaseStatus(status) {
  return String(status || "Pending").toUpperCase().replaceAll(" ", "_");
}

function normalizeCustomer(customer) {
  if (!customer) return null;
  return {
    ...customer,
    name: customer.customer_name,
    phone: customer.phone_number,
  };
}

function normalizeOrder(order) {
  const garments = order.order_garments || [];
  return {
    ...order,
    status: statusLabels[order.order_status] || order.order_status || "Pending",
    customers: normalizeCustomer(order.customers),
    payments: order.payments || [],
    order_garments: garments.map((garment) => ({
      ...garment,
      shirt_measurements: garment.shirt_measurements || [],
      pant_measurements: garment.pant_measurements || [],
    })),
    shirt_measurements: garments
      .filter((garment) => garment.garment_type === "SHIRT")
      .flatMap((garment) => garment.shirt_measurements || []),
    pant_measurements: garments
      .filter((garment) => garment.garment_type === "PANT")
      .flatMap((garment) => garment.pant_measurements || []),
  };
}

function toDatabaseBoolean(value) {
  if (value === "Yes" || value === true) return true;
  if (value === "No" || value === false) return false;
  return null;
}

function normalizeGarment(garment) {
  const type = String(garment.type || garment.garment_type || "").toUpperCase();
  if (type !== "SHIRT" && type !== "PANT") {
    throw new Error("Each garment must be a shirt or pant.");
  }
  const measurements = garment.measurements || {};
  const payload = {
    garment_type: type,
    measurements: Object.fromEntries([
      ...[1, 2, 3, 4, 5, 6].map((number) => {
        const value = measurements[`measurement_${number}`];
        if (value === "" || value == null) return [`measurement_${number}`, null];
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) {
          throw new Error(`Measurement ${number} must be a valid number.`);
        }
        return [`measurement_${number}`, numeric];
      }),
      ["inner_pocket", toDatabaseBoolean(measurements.inner_pocket)],
    ]),
  };

  if (type === "SHIRT") {
    payload.measurements.design_type = measurements.design_type || null;
    payload.measurements.sleeve_type = measurements.sleeve_type || null;
  } else {
    payload.measurements.pocket_position = measurements.pocket_position || null;
  }

  return payload;
}

export async function listOrders(filters = {}) {
  let query = supabase
    .from("orders")
    .select("*, customers(customer_name, phone_number), order_garments(garment_id, garment_type), payments(payment_id, amount)")
    .order("created_at", { ascending: false });
  if (filters.status && filters.status !== "All Orders") query = query.eq("order_status", toDatabaseStatus(filters.status));
  if (filters.from) query = query.gte("order_date", filters.from);
  if (filters.to) query = query.lt("order_date", `${filters.to}T23:59:59.999`);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(normalizeOrder);
}

export async function getOrder(orderId) {
  const { data, error } = await supabase
    .from("orders")
    .select("*, customers(*), order_garments(*, shirt_measurements(*), pant_measurements(*)), payments(*)")
    .eq("order_id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeOrder(data) : null;
}

export async function createOrder(input) {
  if (!input.customerId) throw new Error("Select a customer before creating the order.");
  if (!input.garments?.length) throw new Error("Add at least one garment to the order.");

  if (input.totalPrice === "" || input.totalPrice == null || String(input.totalPrice).trim() === "") {
    throw new Error("Enter the total order amount.");
  }
  const price = Number(input.totalPrice);
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Total price must be a non-negative amount.");
  }

  const paymentAmount = input.advancePayment === "" || input.advancePayment == null
    ? null
    : Number(input.advancePayment);
  if (paymentAmount !== null && (!Number.isFinite(paymentAmount) || paymentAmount <= 0)) {
    throw new Error("Advance payment must be a positive amount.");
  }

  const paymentMethod = input.paymentMethod
    ? input.paymentMethod.toUpperCase().replaceAll(" ", "_")
    : null;
  if (paymentAmount !== null && !["CASH", "UPI", "CARD", "BANK_TRANSFER", "OTHER"].includes(paymentMethod)) {
    throw new Error("Select a valid payment method for the advance payment.");
  }
  if (paymentAmount !== null && !input.allowOverpayment && paymentAmount > price) {
    throw new Error("Advance payment cannot exceed the order total.");
  }

  const { data, error } = await supabase.rpc("create_order_atomic", {
    p_customer_id: input.customerId,
    p_order_date: input.orderDate || null,
    p_delivery_date: input.deliveryDate || null,
    p_order_status: toDatabaseStatus(input.status),
    p_total_amount: price,
    p_notes: input.notes?.trim() || null,
    p_garments: input.garments.map(normalizeGarment),
    p_payment_amount: paymentAmount,
    p_payment_method: paymentMethod,
    p_payment_date: null,
    p_payment_notes: input.paymentNotes?.trim() || null,
    p_allow_overpayment: Boolean(input.allowOverpayment),
  });
  if (error) throw error;

  const created = Array.isArray(data) ? data[0] : data;
  if (!created?.created_order_id || created.created_order_number == null) {
    throw new Error("Order creation returned no order ID or order number.");
  }
  return created;
}

export async function updateOrderStatus(orderId, status) {
  const { data, error } = await supabase
    .from("orders")
    .update({ order_status: toDatabaseStatus(status) })
    .eq("order_id", orderId)
    .select("*, customers(customer_name, phone_number), order_garments(garment_id, garment_type)")
    .single();
  if (error) throw error;
  return normalizeOrder(data);
}
