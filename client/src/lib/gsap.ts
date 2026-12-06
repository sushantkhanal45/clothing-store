import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * GSAP with its plugins registered once. Import from here (not from "gsap") in client
 * components. useGSAP is useLayoutEffect with automatic clean-up of the animations it makes.
 *
 * GSAP is over 100 KB, so only the home page's hero, offer strip and parallax import it
 * directly; smooth scrolling loads it with import() on mouse and trackpad devices only.
 * Anything else that animates uses CSS (scroll reveals) or motion (components/motion).
 */
gsap.registerPlugin(ScrollTrigger, useGSAP);

export { gsap, ScrollTrigger, useGSAP };
