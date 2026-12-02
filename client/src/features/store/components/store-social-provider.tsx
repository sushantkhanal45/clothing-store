"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SocialChannels } from "../models/store.model";

const StoreSocialContext = createContext<SocialChannels>({});

/** Makes the store's social links (saved in the admin) available to shop components deep in the tree. */
export function StoreSocialProvider({ social, children }: { social: SocialChannels; children: ReactNode }) {
  return <StoreSocialContext.Provider value={social}>{children}</StoreSocialContext.Provider>;
}

export const useStoreSocial = () => useContext(StoreSocialContext);
