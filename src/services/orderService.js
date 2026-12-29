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
    shirt_measurements: garments
      .filter((garment) => garment.garment_type === "SHIRT")
      .flatMap((garment) => garment.shirt_measurements || []),
    pant_measurements: garments
      .filter((garment) => garment.garment_type === "PANT")
      .flatMap((garment) => garment.pant_measurements || []),
  };
}

function booleanOption(value) {
  if (value === "Yes") return true;
  if (value === "No") return false;
  return value ?? null;
}

function hasEnteredValues(values) {
  return Object.values(values || {}).some((value) => value !== "" && value !== null && value !== undefined);
}

export async function listOrders(filters = {}) {
  let query = supabase
    .from("orders")
    .select("*, customers(customer_name, phone_number), order_garments(garment_type)")
    .order("created_at", { ascending: false });
  if (filters.status && filters.status !== "All Orders") query = query.eq("order_status", toDatabaseStatus(filters.status));
  if (filters.from) query = query.gte("order_date", filters.from);
  if (filters.to) query = query.lte("order_date", filters.to);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(normalizeOrder);
}

export async function getOrder(id) {
  const { data, error } = await supabase
    .from("orders")
    .select("*, customers(*), order_garments(*, shirt_measurements(*), pant_measurements(*)), payments(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeOrder(data) : null;
}

export async function createOrder(input) {
  const price = input.totalPrice === "" || input.totalPrice == null ? null : Number(input.totalPrice);
  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    throw new Error("Total price must be a non-negative amount.");
  }

  const orderPayload = {
    customer_id: input.customerId || null,
    order_date: input.orderDate || null,
    delivery_date: input.deliveryDate || null,
    notes: input.notes?.trim() || null,
    order_status: toDatabaseStatus(input.status),
    total_amount: price,
  };
  const { data: order, error: orderError } = await supabase.from("orders").insert(orderPayload).select().single();
  if (orderError) throw orderError;

  const garmentIds = [];
  try {
    const garments = [];
    if (input.garments.includes("Shirt")) garments.push(["SHIRT", input.shirt]);
    if (input.garments.includes("Pant")) garments.push(["PANT", input.pant]);

    for (const [type, measurements] of garments) {
      const { data: garment, error: garmentError } = await supabase
        .from("order_garments")
        .insert({ order_id: order.id, garment_type: type })
        .select("id")
        .single();
      if (garmentError) throw garmentError;
      garmentIds.push(garment.id);

      if (!hasEnteredValues(measurements)) continue;
      const measurementPayload = {
        garment_id: garment.id,
        ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((number) => [
          `measurement_${number}`,
          measurements[`measurement_${number}`] ?? null,
        ])),
      };

      if (type === "SHIRT") {
        Object.assign(measurementPayload, {
          design_type: measurements.design_type || null,
          inner_pocket: booleanOption(measurements.inner_pocket),
          sleeve_type: measurements.sleeve_type || null,
        });
        const { error } = await supabase.from("shirt_measurements").insert(measurementPayload);
        if (error) throw error;
      } else {
        Object.assign(measurementPayload, {
          inner_pocket: booleanOption(measurements.inner_pocket),
          pocket_position: measurements.pocket_position || null,
        });
        const { error } = await supabase.from("pant_measurements").insert(measurementPayload);
        if (error) throw error;
      }
    }

    if (input.advancePayment !== "" && input.advancePayment != null) {
      const amount = Number(input.advancePayment);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Advance payment must be a positive amount.");
      }
      const { error } = await supabase.from("payments").insert({
        order_id: order.id,
        amount,
        payment_method: input.paymentMethod ? input.paymentMethod.toUpperCase().replaceAll(" ", "_") : null,
        payment_date: input.orderDate || null,
        notes: input.paymentNotes?.trim() || null,
      });
      if (error) throw error;
    }
  } catch (error) {
    const cleanupErrors = [];
    const paymentCleanup = await supabase.from("payments").delete().eq("order_id", order.id);
    if (paymentCleanup.error) cleanupErrors.push(paymentCleanup.error.message);
    if (garmentIds.length) {
      const shirtCleanup = await supabase.from("shirt_measurements").delete().in("garment_id", garmentIds);
      if (shirtCleanup.error) cleanupErrors.push(shirtCleanup.error.message);
      const pantCleanup = await supabase.from("pant_measurements").delete().in("garment_id", garmentIds);
      if (pantCleanup.error) cleanupErrors.push(pantCleanup.error.message);
    }
    const garmentCleanup = await supabase.from("order_garments").delete().eq("order_id", order.id);
    if (garmentCleanup.error) cleanupErrors.push(garmentCleanup.error.message);
    const orderCleanup = await supabase.from("orders").delete().eq("id", order.id);
    if (orderCleanup.error) cleanupErrors.push(orderCleanup.error.message);
    if (cleanupErrors.length) {
      throw new Error(`${error.message} Rollback was incomplete: ${cleanupErrors.join("; ")}`);
    }
    throw error;
  }
  return order;
}

export async function updateOrderStatus(id, status) {
  const { data, error } = await supabase
    .from("orders")
    .update({ order_status: toDatabaseStatus(status) })
    .eq("id", id)
    .select("*, customers(customer_name, phone_number), order_garments(garment_type)")
    .single();
  if (error) throw error;
  return normalizeOrder(data);
}
