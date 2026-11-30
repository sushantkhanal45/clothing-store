import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { GarmentKind } from "../models/product.model";

/**
 * Demo artwork: tone-on-tone garment silhouettes.
 * Stands in for product photography until a store uploads real images, so the
 * prototype ships without third-party or proprietary assets. Pure SVG, server-rendered.
 */

type Shape = { body: string; panels?: string[]; lines?: string[] };

// Drawn in a 100×100 box.
const SHAPES: Record<GarmentKind, Shape> = {
  tshirt: {
    body: "M33 12 L43 8 Q50 15 57 8 L67 12 L88 27 L79 40 L70 34 L70 92 L30 92 L30 34 L21 40 L12 27 Z",
    lines: ["M43 8 Q50 15 57 8", "M30 86 L70 86", "M21 40 L30 34 M79 40 L70 34"],
  },
  shirt: {
    body: "M36 9 L45 6 L50 13 L55 6 L64 9 L82 19 L92 70 L82 72 L71 33 L71 94 L29 94 L29 33 L18 72 L8 70 L18 19 Z",
    lines: ["M50 14 L50 94", "M45 6 L50 17 L55 6", "M56 36 L65 36 L65 45 L56 45 Z", "M10 63 L20 66 M90 63 L80 66"],
  },
  hoodie: {
    body: "M31 16 Q33 4 50 4 Q67 4 69 16 L86 25 L95 78 L84 80 L74 42 L74 94 L26 94 L26 42 L16 80 L5 78 L14 25 Z",
    panels: ["M37 68 L63 68 L67 85 L33 85 Z"],
    lines: ["M39 10 Q50 26 61 10", "M46 20 L45 34 M54 20 L55 34", "M26 88 L74 88"],
  },
  jacket: {
    body: "M35 8 L44 6 L50 12 L56 6 L65 8 L84 18 L93 76 L82 78 L72 36 L73 86 L27 86 L28 36 L18 78 L7 76 L16 18 Z",
    panels: ["M32 54 L44 54 L44 64 L32 64 Z", "M56 54 L68 54 L68 64 L56 64 Z"],
    lines: ["M50 13 L50 86", "M44 6 L47 20 L50 12 L53 20 L56 6", "M27 80 L73 80", "M33 30 L44 30 M56 30 L67 30"],
  },
  dress: {
    body: "M39 5 L44 5 Q50 13 56 5 L61 5 L63 27 Q59 34 61 40 L82 95 Q50 99 18 95 L39 40 Q41 34 37 27 Z",
    lines: ["M38 38 Q50 41 62 38", "M45 44 L40 95 M55 44 L60 95"],
  },
  kurta: {
    body: "M37 6 L44 4 Q50 12 56 4 L63 6 L83 17 L90 50 L80 52 L72 29 L73 68 L79 97 L21 97 L27 68 L28 29 L20 52 L10 50 L17 17 Z",
    panels: ["M23 88 L77 88 L79 97 L21 97 Z"],
    lines: ["M50 12 L50 36", "M44 4 Q50 19 56 4", "M27 68 L35 97 M73 68 L65 97", "M12 44 L21 46 M88 44 L79 46"],
  },
  trousers: {
    body: "M28 5 L72 5 L77 96 L57 96 L50 32 L43 96 L23 96 Z",
    lines: ["M28 11 L72 11", "M37 18 L33 92 M63 18 L67 92", "M50 11 L50 28"],
  },
  skirt: {
    body: "M33 10 L67 10 L83 90 Q50 97 17 90 Z",
    lines: ["M33 16 L67 16", "M44 22 L37 92 M56 22 L63 92"],
  },
  sneaker: {
    body: "M8 62 L11 42 Q22 43 31 36 L44 27 Q50 33 59 35 L80 44 Q93 49 93 60 L93 66 L8 66 Z",
    panels: ["M7 66 L94 66 L94 71 Q92 75 86 75 L12 75 Q7 75 7 71 Z"],
    lines: ["M38 36 L46 42 M43 32 L51 38 M48 29 L56 35", "M11 50 Q30 52 44 44", "M62 52 Q76 54 90 58"],
  },
  boot: {
    body: "M30 10 L57 10 L58 56 Q80 59 89 67 L90 79 L29 79 Z",
    panels: ["M28 79 L91 79 L91 86 L28 86 Z", "M49 14 L51 50 L57 50 L56 14 Z"],
    lines: ["M33 10 L33 4 L39 4 L39 10"],
  },
  bag: {
    body: "M16 42 L84 42 L88 88 Q88 92 84 92 L16 92 Q12 92 12 88 Z",
    panels: ["M16 42 L84 42 L82 62 Q50 70 18 62 Z"],
    lines: ["M30 42 Q31 8 50 8 Q69 8 70 42", "M48 64 L52 64 L52 70 L48 70 Z"],
  },
  cap: {
    body: "M16 62 Q16 26 50 24 Q82 26 82 60 Z",
    panels: ["M58 56 Q86 56 97 65 Q91 72 66 68 L42 64 Z"],
    lines: ["M50 25 Q45 42 43 62", "M50 25 Q60 40 66 58", "M48 22 L52 22 L52 25 L48 25 Z"],
  },
  shawl: {
    // Folded shawl with fringed edge.
    body: "M12 34 Q50 28 88 34 L88 74 Q50 68 12 74 Z",
    panels: ["M12 44 Q50 38 88 44 L88 50 Q50 44 12 50 Z", "M12 62 Q50 56 88 62 L88 66 Q50 60 12 66 Z"],
    lines: [
      "M16 74 L15 81 M22 73.4 L21.5 80.5 M28 72.8 L28 80 M34 72.3 L34 79.5 M40 71.9 L40 79 M46 71.6 L46 79 M52 71.6 L52 79 M58 71.8 L58 79 M64 72.2 L64 79.5 M70 72.6 L70 80 M76 73.2 L76.5 80.5 M82 73.8 L83 81",
    ],
  },
};

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Mixes a colour into warm ivory to build a matching backdrop tint. */
export function tint(hex: string, amount = 0.16) {
  const [r, g, b] = hexToRgb(hex);
  const [ir, ig, ib] = [245, 242, 237];
  const mix = (c: number, i: number) => Math.round(i + (c - i) * amount);
  return `rgb(${mix(r, ir)} ${mix(g, ig)} ${mix(b, ib)})`;
}

export function defaultBackdrop(colour: string) {
  const l = luminance(colour);
  if (l > 0.78) return "#E8E2D9";
  // Very dark garments get a lighter, warmer backdrop instead of a grey tint.
  return l < 0.3 ? tint(colour, 0.09) : tint(colour);
}

type GarmentProps = {
  kind: GarmentKind;
  colour: string;
  mirrored?: boolean;
  className?: string;
};

/** A single garment silhouette on a transparent background. */
export function Garment({ kind, colour, mirrored, className }: GarmentProps) {
  const id = useId();
  const shape = SHAPES[kind];
  const isLight = luminance(colour) > 0.6;
  const detail = isLight ? "rgba(25,25,25,0.16)" : "rgba(255,255,255,0.2)";
  const panel = isLight ? "rgba(25,25,25,0.07)" : "rgba(0,0,0,0.18)";

  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={isLight ? 0.35 : 0.14} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={isLight ? 0.06 : 0.16} />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="99" rx="34" ry="2.4" fill="#000" opacity="0.07" />
      <g transform={mirrored ? "translate(100 0) scale(-1 1)" : undefined}>
        <path d={shape.body} fill={colour} />
        {shape.panels?.map((d) => <path key={d} d={d} fill={panel} />)}
        <path d={shape.body} fill={`url(#${id}-sheen)`} />
        {shape.lines?.map((d) => (
          <path key={d} d={d} fill="none" stroke={detail} strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
}

type ProductArtProps = {
  kind: GarmentKind;
  colour: string;
  backdrop?: string;
  view?: "front" | "back";
  className?: string;
};

/** Garment centred on a tinted backdrop. Fills its parent; the parent sets the aspect ratio. */
export function ProductArt({ kind, colour, backdrop, view = "front", className }: ProductArtProps) {
  const isAccessory = kind === "sneaker" || kind === "boot" || kind === "bag" || kind === "cap";
  return (
    <div
      className={cn("absolute inset-0 grid place-items-center", className)}
      style={{ backgroundColor: backdrop ?? (view === "back" ? tint(colour, 0.24) : defaultBackdrop(colour)) }}
    >
      <Garment
        kind={kind}
        colour={colour}
        mirrored={view === "back"}
        className={cn(isAccessory ? "w-[62%]" : "w-[68%]", view === "back" && "scale-[1.04]")}
      />
    </div>
  );
}

type CompositionProps = {
  items: { kind: GarmentKind; colour: string }[];
  /** Size of the square stage relative to the frame's shorter side. */
  scale?: number;
  className?: string;
  /** Overlays positioned in the same square stage (e.g. shop-the-look hotspots). */
  children?: ReactNode;
};

// Layered placements for 1–3 garments, as % of the frame.
const PLACEMENTS = [
  [{ left: 18, top: 12, width: 64, rotate: 0 }],
  [
    { left: 4, top: 10, width: 56, rotate: -4 },
    { left: 42, top: 22, width: 54, rotate: 5 },
  ],
  [
    { left: 2, top: 16, width: 46, rotate: -6 },
    { left: 28, top: 6, width: 48, rotate: 0 },
    { left: 54, top: 22, width: 44, rotate: 6 },
  ],
];

/**
 * Editorial arrangement of several garments for campaign banners.
 * The garments sit on a centred square stage sized with container query units,
 * so the composition holds together in portrait, square and landscape frames.
 */
export function GarmentComposition({ items, scale = 0.92, className, children }: CompositionProps) {
  const placements = PLACEMENTS[Math.min(items.length, 3) - 1] ?? [];
  return (
    <div className={cn("absolute inset-0 grid place-items-center [container-type:size]", className)}>
      <div
        className="relative aspect-square"
        style={{ width: `min(${scale * 100}cqw, ${scale * 100}cqh)` }}
      >
      <div aria-hidden="true">
      {items.slice(0, 3).map((item, index) => {
        const place = placements[index]!;
        return (
          <div
            key={`${item.kind}-${index}`}
            className="absolute"
            style={{
              left: `${place.left}%`,
              top: `${place.top}%`,
              width: `${place.width}%`,
              transform: `rotate(${place.rotate}deg)`,
            }}
          >
            <Garment kind={item.kind} colour={item.colour} className="w-full" />
          </div>
        );
      })}
      </div>
      {children}
      </div>
    </div>
  );
}
