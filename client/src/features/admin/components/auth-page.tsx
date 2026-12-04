import type { ReactNode } from "react";
import { getStore } from "@/features/store/services/store.service";

/** The signed-out admin pages (sign in, forgotten password): the store's name over one small card. */
export async function AuthPage({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { name } = await getStore();
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="heading-display mb-8 text-center text-[1.75rem] font-semibold tracking-[-0.02em]">
          {name}
          <span className="text-accent">.</span>
        </p>
        <div className="rounded-md border border-border bg-background p-7">
          <h1 className="text-lg font-bold">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">{description}</p>
          {children}
        </div>
        {footer && <div className="mt-6 text-center text-xs text-muted-foreground">{footer}</div>}
      </div>
    </div>
  );
}
