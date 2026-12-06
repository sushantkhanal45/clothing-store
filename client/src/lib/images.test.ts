import { getImageProps } from "next/image";
import { describe, expect, it } from "vitest";
import imageLoader from "./image-loader";
import { resizable, resizedUrl } from "./images";

/** A photo link as the product import writes it. */
const IMPORTED = "https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=900&h=1200&fit=crop&auto=format&q=80";
const query = (url: string) => Object.fromEntries(new URL(url).searchParams);

describe("resizable", () => {
  it("is true for photos on Unsplash and uploaded to Cloudinary", () => {
    for (const url of [
      IMPORTED,
      "https://images.unsplash.com/photo-1",
      "https://res.cloudinary.com/demo/image/upload/v1/hero.jpg",
      "https://res.cloudinary.com/demo/image/upload/hero.jpg?_a=2",
    ]) {
      expect(resizable(url), url).toBe(true);
    }
  });

  it("is false for the shop's own files and for photos elsewhere, which are shown as they are", () => {
    for (const url of [
      "/images/campaigns/hero-desktop.jpg",
      "http://images.unsplash.com/photo-1",
      "https://images.unsplash.com.example.com/photo-1",
      "https://plus.unsplash.com/premium_photo-1",
      "//images.unsplash.com/photo-1",
      "/\\images.unsplash.com/photo-1",
      "https://images.unsplash.com/photo-1?h=1200",
      "https://res.cloudinary.com/demo/video/upload/v1/clip.mp4",
      "https://res.cloudinary.com/demo/image/fetch/https://example.com/hero.jpg",
      "https://res.cloudinary.com/demo/image/upload/s--Ab1Cd2--/v1/hero.jpg",
      "https://example.com/hero.jpg",
      "hero.jpg",
      "",
    ]) {
      expect(resizable(url), url).toBe(false);
    }
  });
});

describe("resizedUrl", () => {
  it("asks Unsplash for the width shown, keeping the crop, in a format the browser takes", () => {
    expect(query(resizedUrl(IMPORTED, 384))).toEqual({ w: "384", h: "512", fit: "crop", auto: "format", q: "75" });
    expect(query(resizedUrl(IMPORTED, 640, 60))).toMatchObject({ w: "640", h: "853", q: "60" });
  });

  it("asks Unsplash for the width a large screen needs, past the link's own, so the photo stays sharp", () => {
    expect(query(resizedUrl(IMPORTED, 1920))).toMatchObject({ w: "1920", h: "2560" });
    expect(query(resizedUrl(IMPORTED, 3840))).toMatchObject({ w: "2560", h: "3413" });
    expect(query(resizedUrl("https://images.unsplash.com/photo-1", 1920))).toEqual({ w: "1920", auto: "format", q: "75" });
  });

  it("drops a fixed format and pixel density from an Unsplash link", () => {
    expect(query(resizedUrl("https://images.unsplash.com/photo-1?w=1200&fm=jpg&dpr=2", 640))).toEqual({ w: "640", auto: "format", q: "75" });
  });

  it("adds a Cloudinary step after the link's own steps, before the version", () => {
    const cloud = "https://res.cloudinary.com/demo/image/upload";
    expect(resizedUrl(`${cloud}/v1/shop/hero.jpg`, 640)).toBe(`${cloud}/c_limit,w_640,f_auto,q_auto/v1/shop/hero.jpg`);
    expect(resizedUrl(`${cloud}/c_fill,w_800,h_1000/v12/hero.jpg`, 384)).toBe(`${cloud}/c_fill,w_800,h_1000/c_limit,w_384,f_auto,q_auto/v12/hero.jpg`);
    expect(resizedUrl(`${cloud}/my_folder/hero.jpg?_a=2`, 828, 80)).toBe(`${cloud}/c_limit,w_828,f_auto,q_80/my_folder/hero.jpg?_a=2`);
  });

  it("returns any other link as it is", () => {
    expect(resizedUrl("/images/products/linen-shirt.jpg", 640)).toBe("/images/products/linen-shirt.jpg");
    expect(resizedUrl("https://example.com/hero.jpg", 640)).toBe("https://example.com/hero.jpg");
  });
});

describe("next/image with the loader", () => {
  it("offers an Unsplash photo at each width, in the link's 3:4 shape", () => {
    const { props } = getImageProps({ src: IMPORTED, alt: "", fill: true, sizes: "(min-width: 1024px) 22vw, 48vw", loader: imageLoader });
    const offers = props.srcSet!.split(", ").map((entry) => entry.split(" "));
    expect(offers.length).toBeGreaterThan(3);
    for (const [url, width] of offers) {
      expect(url.startsWith("https://images.unsplash.com/photo-1581655353564-df123a1eb820?")).toBe(true);
      const w = Math.min(parseInt(width), 2560);
      expect(query(url)).toMatchObject({ w: String(w), h: String(Math.round((w * 4) / 3)) });
    }
  });

  it("shows the shop's own photo as it is, with one link", () => {
    const src = "/images/products/linen-shirt.jpg";
    const { props } = getImageProps({ src, alt: "", fill: true, sizes: "48vw", loader: imageLoader, unoptimized: !resizable(src) });
    expect(props.src).toBe(src);
    expect(props.srcSet).toBeUndefined();
  });
});
