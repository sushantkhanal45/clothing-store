/** Adds prefilled text to a WhatsApp link (wa.me supports `?text=`; Instagram and Facebook don't). */
export function whatsappLink(base: string, text?: string): string {
  if (!text) return base;
  return `${base}${base.includes("?") ? "&" : "?"}text=${encodeURIComponent(text)}`;
}
