import { CACHE_TAGS } from "@/constants/app";

/**
 * Lets the admin tell the shop tabs open in the same browser that something customers can
 * see has changed (store details, the demo switch, a product, stock). Those tabs then reload
 * that part instead of showing pages the browser saved earlier, which it otherwise keeps for
 * up to 5 minutes. Other browsers catch up on their own within that time.
 */
const CHANNEL = "shop-changes";

/** A part of the shop an admin change can affect: "products", "store" (name, contact, menu…) or "collections". */
export type ShopPart = keyof typeof CACHE_TAGS;

export const isShopPart = (value: unknown): value is ShopPart => typeof value === "string" && Object.hasOwn(CACHE_TAGS, value);

export function announceShopChange(part: ShopPart): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(part);
  channel.close();
}

/** Calls `handler` with the part another tab says has changed. Returns a function that stops listening. */
export function onShopChange(handler: (part: ShopPart) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (isShopPart(event.data)) handler(event.data);
  };
  return () => channel.close();
}
