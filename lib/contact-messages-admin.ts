import { createClient } from "./supabase/client";

// Gerçek Supabase `contact_messages` tablosuna bağlı sürüm. Eski
// lib/contact-messages.ts localStorage kullanıyordu; bu dosya onun yerini alır
// (bkz. supabase/migrations/0012).
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

function toContactMessage(row: ContactMessageRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    message: row.message,
    createdAt: row.created_at,
  };
}

export async function getContactMessagesAdmin(): Promise<ContactMessage[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("contact_messages")
    .select("id, name, email, message, created_at")
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as ContactMessageRow[]).map(toContactMessage);
}

export async function addContactMessageAdmin(input: { name: string; email: string; message: string }): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("contact_messages").insert(input);
  if (error) throw new Error(error.message);
}

export async function deleteContactMessageAdmin(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
