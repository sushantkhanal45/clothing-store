"use client";

import { useState, type FormEvent } from "react";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { whatsappLink } from "@/lib/social";

/**
 * Contact form that opens WhatsApp with the message prefilled, so it works without a
 * backend. A server-side contact inbox can replace this later.
 */
export function WhatsAppMessageForm({ whatsapp }: { whatsapp: string }) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (message.trim().length < 5) {
      setError("Write a short message so we know how to help.");
      return;
    }
    setError(null);
    const text = name.trim() ? `Hi, I'm ${name.trim()}. ${message.trim()}` : message.trim();
    window.open(whatsappLink(whatsapp, text), "_blank", "noopener,noreferrer");
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Input label="Your name (optional)" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <Textarea
        label="Message"
        rows={5}
        placeholder="Ask about sizes, an order, or a product you saw on Instagram…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        error={error ?? undefined}
      />
      <Button type="submit" size="lg" className="justify-self-start">
        <WhatsAppIcon /> Send on WhatsApp
      </Button>
    </form>
  );
}
