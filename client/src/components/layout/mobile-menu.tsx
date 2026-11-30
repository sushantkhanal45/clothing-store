"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from "@/components/icons/brand-icons";
import type { NavItem, SocialChannels } from "@/features/store/models/store.model";
import { cn } from "@/lib/cn";
import { ROUTES } from "@/constants/routes";

type MobileMenuProps = { items: NavItem[]; social: SocialChannels; storeName: string };

/**
 * Mobile navigation drawer built on the native <dialog>: focus trapping, Escape
 * to close and an inert background come from the browser.
 */
export function MobileMenu({ items, social, storeName }: MobileMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const open = () => {
    dialogRef.current?.showModal();
    document.documentElement.style.overflow = "hidden";
  };
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="grid size-11 place-items-center text-foreground [&_svg]:size-[1.35rem]"
      >
        <Menu strokeWidth={1.6} />
      </button>

      <dialog
        ref={dialogRef}
        aria-label={`${storeName} menu`}
        onClose={() => (document.documentElement.style.overflow = "")}
        onClick={(event) => event.target === dialogRef.current && close()}
        className={cn(
          "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(23rem,88vw)] max-w-none bg-background p-0 text-foreground",
          "translate-x-full transition-[translate,overlay,display] transition-discrete duration-300 ease-out open:translate-x-0 starting:open:translate-x-full",
          "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0",
        )}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pr-1 pl-4">
            <span className="eyebrow text-muted-foreground">Menu</span>
            <button type="button" onClick={close} aria-label="Close menu" className="grid size-11 place-items-center [&_svg]:size-5">
              <X strokeWidth={1.6} />
            </button>
          </div>

          <nav aria-label="Mobile categories" className="flex-1 overflow-y-auto overscroll-contain">
            <ul className="divide-y divide-border">
              {items.map((item) => {
                const hasMenu = Boolean(item.groups?.length);
                const isOpen = expanded === item.label;
                const panelId = `mobile-nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`;
                return (
                  <li key={item.label}>
                    {hasMenu ? (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setExpanded(isOpen ? null : item.label)}
                        className="flex h-14 w-full items-center justify-between px-4 text-left text-[0.9375rem] font-semibold"
                      >
                        {item.label}
                        <ChevronDown className={cn("size-4 transition-transform duration-200", isOpen && "rotate-180")} />
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={close}
                        className={cn("flex h-14 items-center px-4 text-[0.9375rem] font-semibold", item.emphasis === "sale" && "text-sale")}
                      >
                        {item.label}
                      </Link>
                    )}

                    {hasMenu && (
                      <div id={panelId} hidden={!isOpen} className="bg-surface px-4 pt-1 pb-4">
                        <Link href={item.href} onClick={close} className="flex h-11 items-center text-sm font-semibold underline underline-offset-4">
                          Shop all {item.label.toLowerCase()}
                        </Link>
                        {item.groups!.flatMap((group) => group.links).map((link) => (
                          <Link key={link.href} href={link.href} onClick={close} className="flex h-11 items-center text-sm text-foreground">
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <ul className="grid gap-0.5 border-t border-border px-4 py-4 text-sm text-muted-foreground">
              {[
                { label: "About us", path: ROUTES.about },
                { label: "Contact", path: ROUTES.contact },
                { label: "Delivery & returns", path: ROUTES.policies },
              ].map((link) => (
                <li key={link.path}>
                  <Link href={link.path} onClick={close} className="flex h-10 items-center hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-1 border-t border-border px-2 py-2 pb-safe">
            {social.whatsapp && (
              <a href={`https://wa.me/${social.whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex h-11 flex-1 items-center justify-center gap-2 bg-surface text-sm font-semibold">
                <WhatsAppIcon className="size-5" /> Chat with us
              </a>
            )}
            {social.instagram && (
              <a href={`https://instagram.com/${social.instagram}`} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid size-11 place-items-center">
                <InstagramIcon className="size-5" />
              </a>
            )}
            {social.facebook && (
              <a href={`https://facebook.com/${social.facebook}`} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="grid size-11 place-items-center">
                <FacebookIcon className="size-5" />
              </a>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
