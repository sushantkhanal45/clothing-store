import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from "@/components/icons/brand-icons";
import { WhatsAppMessageForm } from "@/features/store/components/whatsapp-message-form";
import { getStore } from "@/features/store/services/store.service";

export const metadata: Metadata = { title: "Contact us", description: "Questions about sizes, orders or delivery? Get in touch." };

export default async function ContactPage() {
  const store = await getStore();
  const { contact, social } = store;

  const channels = [
    { icon: Phone, label: "Call us", value: contact.phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}` },
    { icon: Mail, label: "Email", value: contact.email, href: `mailto:${contact.email}` },
    { icon: MapPin, label: "Visit", value: contact.address, href: contact.mapUrl },
    { icon: Clock, label: "Hours", value: contact.hours },
  ];

  return (
    <div className="container-page pt-8 pb-16 lg:pt-14 lg:pb-24">
      <div className="max-w-2xl">
        <p className="eyebrow text-editorial">Contact</p>
        <h1 className="heading-display mt-3 text-display-lg">We&apos;re here to help</h1>
        <p className="mt-4 text-[0.9375rem] text-muted-foreground">
          Questions about sizes, an order or delivery? The quickest way to reach us is WhatsApp. We usually reply within minutes during opening hours.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <ul className="divide-y divide-border border-y border-border">
            {channels.map(({ icon: Icon, label, value, href }) => (
              <li key={label} className="flex gap-4 py-4">
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-editorial" strokeWidth={1.6} />
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">{label}</p>
                  {href ? (
                    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="text-sm font-semibold hover:text-accent">
                      {value}
                    </a>
                  ) : (
                    <p className="text-sm font-semibold">{value}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            {social.whatsapp && (
              <a href={social.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1f8f4e] px-5 text-sm font-semibold text-white hover:bg-[#1a7a43]">
                <WhatsAppIcon className="size-4" /> WhatsApp
              </a>
            )}
            {social.instagram && (
              <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong px-5 text-sm font-semibold hover:border-foreground">
                <InstagramIcon className="size-4" /> Instagram
              </a>
            )}
            {social.facebook && (
              <a href={social.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong px-5 text-sm font-semibold hover:border-foreground">
                <FacebookIcon className="size-4" /> Facebook
              </a>
            )}
          </div>
        </div>

        {social.whatsapp && (
          <div className="bg-surface p-6 lg:col-span-7 lg:p-8">
            <h2 className="text-lg font-bold">Send us a message</h2>
            <p className="mt-1 mb-5 text-sm text-muted-foreground">This opens WhatsApp with your message ready to send.</p>
            <WhatsAppMessageForm whatsapp={social.whatsapp} />
          </div>
        )}
      </div>
    </div>
  );
}
