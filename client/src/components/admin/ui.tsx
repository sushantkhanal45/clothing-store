"use client";

/* eslint-disable @next/next/no-img-element */
import { Check, ImageIcon, Trash2, Upload, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/* ---------- Layout bits ---------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="heading-display text-display-sm">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-md border border-border bg-background", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

const pillTones = {
  green: "bg-success/10 text-success",
  amber: "bg-sale-surface/20 text-sale",
  red: "bg-danger/10 text-danger",
  violet: "bg-accent-soft text-accent",
  grey: "bg-surface text-muted-foreground",
  dark: "bg-foreground text-background",
} as const;
export type PillTone = keyof typeof pillTones;

export function StatusPill({ tone = "grey", children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold", pillTones[tone])}>
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** A small square button with only an icon; `label` is read out and shown on hover. */
export function IconButton({ label, children, className, ...props }: { label: string } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-semibold">{label}</span>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("flex items-center justify-between gap-4", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      {(label || description) && (
        <span className="grid">
          {label && <span className="text-sm font-semibold">{label}</span>}
          {description && <span className="text-xs text-muted-foreground">{description}</span>}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-50",
          checked ? "bg-accent" : "bg-border-strong",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-background shadow transition-transform",
            checked && "translate-x-4",
          )}
        />
      </button>
    </label>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("scroll-row mb-5 gap-1 border-b border-border", className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors",
            value === tab.id
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className="rounded-full bg-surface px-1.5 text-2xs text-muted-foreground">{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="grid place-items-center gap-1 px-6 py-14 text-center">
      <ImageIcon className="mb-2 size-8 text-subtle-foreground" />
      <p className="text-sm font-bold">{title}</p>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}

/** Small money formatter used across the admin. */
export const rs = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;

/* ---------- Toasts ---------- */

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 2600);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
        {message && (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-md bg-foreground px-4 py-3 text-sm font-semibold text-background shadow-lg">
            <Check className="size-4 text-success" /> {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------- Drawer ---------- */

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={cn("fixed inset-0 z-[60]", open ? "visible" : "invisible")} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={cn("absolute inset-0 bg-foreground/40 transition-opacity", open ? "opacity-100" : "opacity-0")}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-background shadow-2xl transition-transform duration-200",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="-mt-2 -mr-2">
            <X />
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-border bg-surface/50 px-5 py-3.5">{footer}</footer>}
      </aside>
    </div>
  );
}

/* ---------- Image upload ---------- */

export type UploadedImage = { id: string; url: string; name: string };

const uid = () => Math.random().toString(36).slice(2, 9);
const toImages = (files: FileList | File[]): UploadedImage[] =>
  Array.from(files)
    .filter((f) => f.type.startsWith("image/"))
    .map((f) => ({ id: uid(), url: URL.createObjectURL(f), name: f.name }));

function DropZone({
  onFiles,
  multiple,
  className,
  children,
}: {
  onFiles: (files: FileList) => void;
  multiple?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const inputId = useId();
  const [over, setOver] = useState(false);
  return (
    <label
      htmlFor={inputId}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed text-center transition-colors",
        over ? "border-accent bg-accent-soft" : "border-border-strong bg-surface/50 hover:border-foreground/50 hover:bg-surface",
        className,
      )}
    >
      <input
        id={inputId}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => e.target.files?.length && onFiles(e.target.files)}
      />
      {children}
    </label>
  );
}

/** Multiple images: drag in, drag to reorder, first image is the cover. */
export function ImageUploader({ initial = [] }: { initial?: string[] }) {
  const [images, setImages] = useState<UploadedImage[]>(() =>
    initial.map((url) => ({ id: uid(), url, name: url.split("/").pop() ?? "image" })),
  );
  const dragId = useRef<string | null>(null);

  const move = (from: string, to: string) =>
    setImages((list) => {
      const a = list.findIndex((i) => i.id === from);
      const b = list.findIndex((i) => i.id === to);
      if (a < 0 || b < 0 || a === b) return list;
      const next = [...list];
      next.splice(b, 0, next.splice(a, 1)[0]);
      return next;
    });

  return (
    <div className="grid gap-3">
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((img, index) => (
            <li
              key={img.id}
              draggable
              onDragStart={() => (dragId.current = img.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => dragId.current && move(dragId.current, img.id)}
              className="group relative aspect-[3/4] cursor-grab overflow-hidden rounded-sm border border-border bg-surface active:cursor-grabbing"
            >
              <img src={img.url} alt={img.name} className="size-full object-cover" />
              {index === 0 && (
                <span className="absolute top-1.5 left-1.5 rounded-xs bg-foreground px-1.5 py-0.5 text-[0.625rem] font-bold tracking-wider text-background uppercase">
                  Cover
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-foreground/70 to-transparent p-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                {index !== 0 ? (
                  <button
                    type="button"
                    onClick={() => setImages((l) => [l[index], ...l.filter((_, i) => i !== index)])}
                    className="rounded-xs bg-background/90 px-1.5 py-1 text-[0.625rem] font-bold"
                  >
                    Make cover
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() => setImages((l) => l.filter((i) => i.id !== img.id))}
                  className="grid size-6 place-items-center rounded-xs bg-background/90 text-danger"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <DropZone multiple onFiles={(files) => setImages((l) => [...l, ...toImages(files)])} className="px-4 py-7">
        <Upload className="size-5 text-muted-foreground" />
        <p className="text-sm font-semibold">Drop photos here or click to upload</p>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP. Portrait 3:4 (900 × 1200) works best. Drag to reorder.</p>
      </DropZone>
    </div>
  );
}

/** One image slot (banner, category photo). Shows a preview with Replace / Remove. */
export function SingleImage({
  initial,
  aspect = "aspect-[4/3]",
  label = "Upload image",
  hint,
  className,
}: {
  initial?: string;
  aspect?: string;
  label?: string;
  hint?: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | undefined>(initial);
  const inputRef = useRef<HTMLInputElement>(null);

  const onFiles = (files: FileList) => {
    const [first] = toImages(files);
    if (first) setUrl(first.url);
  };

  if (!url)
    return (
      <DropZone onFiles={onFiles} className={cn(aspect, "w-full", className)}>
        <Upload className="size-5 text-muted-foreground" />
        <p className="text-sm font-semibold">{label}</p>
        {hint && <p className="px-3 text-xs text-muted-foreground">{hint}</p>}
      </DropZone>
    );

  return (
    <div className={cn("group relative overflow-hidden rounded-md border border-border bg-surface", aspect, className)}>
      <img src={url} alt="" className="size-full object-cover" />
      <div className="absolute inset-x-0 bottom-0 flex gap-2 bg-gradient-to-t from-foreground/70 to-transparent p-3 pt-8">
        <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files && onFiles(e.target.files)} />
        <Button size="sm" variant="inverse" onClick={() => inputRef.current?.click()}>
          <Upload /> Replace
        </Button>
        <Button size="sm" variant="inverse" onClick={() => setUrl(undefined)} aria-label="Remove image">
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
