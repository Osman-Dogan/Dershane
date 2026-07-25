export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  message: string;
  createdAt: string; // ISO
}

const STORAGE_KEY = "dershane-contact-messages";
export const CONTACT_MESSAGES_EVENT = "dershane-contact-messages-updated";

export function getContactMessages(): ContactMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ContactMessage[]) : [];
  } catch {
    return [];
  }
}

export function addContactMessage(input: { name: string; email: string; message: string }): ContactMessage {
  const newMessage: ContactMessage = { id: Date.now(), ...input, createdAt: new Date().toISOString() };
  const next = [newMessage, ...getContactMessages()];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(CONTACT_MESSAGES_EVENT));
  return newMessage;
}

export function deleteContactMessage(id: number) {
  const next = getContactMessages().filter((m) => m.id !== id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(CONTACT_MESSAGES_EVENT));
}
