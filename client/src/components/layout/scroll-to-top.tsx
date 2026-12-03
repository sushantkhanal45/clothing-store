
"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { smoothScrollTo } from "@/components/motion/smooth-scroll";

export function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 400);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => smoothScrollTo(0)}
      aria-label="Scroll to top"
      title="Scroll to top"
      className="
        fixed
        right-5
        bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+1rem)]
        lg:right-8
        lg:bottom-8
        z-40
        flex size-12
        items-center justify-center
        rounded-full
        border border-[#D4AF37]/50
        bg-[#171717]
        text-white
        shadow-[0_4px_18px_rgba(0,0,0,0.22)]
        transition-all duration-300
        hover:-translate-y-1
        hover:bg-[#D4AF37]
        hover:text-black
        hover:shadow-lg
        focus-visible:outline-2
        focus-visible:outline-offset-4
        focus-visible:outline-[#D4AF37]
      "
    >
      <ArrowUp size={20} strokeWidth={2.2} />
    </button>
  );
}
