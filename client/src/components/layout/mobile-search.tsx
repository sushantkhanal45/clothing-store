"use client";

import { Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { SearchForm } from "./search-form";

/** Search icon that expands a full-width search row under the mobile header. */
export function MobileSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-search-panel"
        aria-label={open ? "Close search" : "Search"}
        className="grid size-11 place-items-center text-foreground [&_svg]:size-[1.3rem]"
      >
        {open ? <X strokeWidth={1.6} /> : <Search strokeWidth={1.6} />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="mobile-search-panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute inset-x-0 top-full overflow-hidden border-b border-border bg-background lg:hidden"
          >
            <div className="container-page py-3">
              <SearchForm action="/search" autoFocus />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
