import { supabase } from "./supabase";

export async function listCustomers(search = "") {
  let query = supabase.from("customers").select("id, customer_name, phone_number, created_at, updated_at").order("created_at", { ascending: false });
  if (search) query = query.or(`customer_name.ilike.%${search}%,phone_number.ilike.%${search}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function findCustomerByPhone(phone) {
  if (!phone) return [];
  const { data, error } = await supabase.from("customers").select("id, customer_name, phone_number").eq("phone_number", phone).limit(5);
  if (error) throw error;
  return data || [];
}

export async function getCustomer(id) {
  const { data, error } = await supabase.from("customers").select("id, customer_name, phone_number, created_at, updated_at").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveCustomer(input, id) {
  const payload = {
    customer_name: input.name?.trim() || null,
    phone_number: input.phone?.trim() || null,
  };

  const query = id
    ? supabase.from("customers").update(payload).eq("id", id).select().single()
    : supabase.from("customers").insert(payload).select().single();
  const { data, error } = await query;
  if (error) throw error;
  return data;
}