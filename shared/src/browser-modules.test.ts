import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The files every page of the shop uses in the browser (see index.ts). */
const BROWSER_MODULES = ["store-settings.ts", "payment-methods.ts", "delivery.ts"];

/** What a file imports at run time: `import type` lines are left out when it's compiled. */
function runtimeImports(file: string): string[] {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  return [...source.matchAll(/^import (?!type )[^;]*?from "([^"]+)";/gms)].map((match) => match[1]!);
}

describe("the shared files the shop's pages load in the browser", () => {
  it("don't use zod, directly or through another file", () => {
    const seen = new Set<string>();
    const queue = [...BROWSER_MODULES];
    while (queue.length > 0) {
      const file = queue.shift()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const target of runtimeImports(file)) {
        expect(target, `${file} imports ${target}`).not.toBe("zod");
        if (target.startsWith("./")) queue.push(target.slice(2).replace(/\.js$/, ".ts"));
      }
    }
    // The walk reached the files they use (delivery.ts uses nepal.ts).
    expect([...seen].sort()).toEqual(["delivery.ts", "nepal.ts", "payment-methods.ts", "store-settings.ts"]);
  });
});
