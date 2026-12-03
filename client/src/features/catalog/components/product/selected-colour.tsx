"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type SelectedColour = [colour: string, setColour: (colour: string) => void];

const SelectedColourContext = createContext<SelectedColour | null>(null);

/** Shares the colour picked in the purchase panel with the gallery, which then shows that colour's photos. */
export function SelectedColourProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const state = useState(initial);
  return <SelectedColourContext value={state}>{children}</SelectedColourContext>;
}

/** The picked colour: shared inside SelectedColourProvider, otherwise the component's own. */
export function useSelectedColour(initial: string): SelectedColour {
  const shared = useContext(SelectedColourContext);
  const own = useState(initial);
  return shared ?? own;
}
