import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { shrinkLogo } from "@/lib/logo-resize";

const make = (w: number, h: number, fmt: "png" | "jpeg") =>
  sharp({ create: { width: w, height: h, channels: 4, background: { r: 10, g: 120, b: 100, alpha: 1 } } })[fmt]().toBuffer();

describe("shrinkLogo", () => {
  it("shrinks a big PNG to the longest side limit, keeping proportions", async () => {
    const out = await shrinkLogo(await make(2000, 1000, "png"), "png", 600);
    const m = await sharp(out).metadata();
    expect(m.format).toBe("png");
    expect(m.width).toBe(600);
    expect(m.height).toBe(300);
  });
  it("shrinks a big JPEG and keeps the format", async () => {
    const m = await sharp(await shrinkLogo(await make(1200, 1200, "jpeg"), "jpg", 600)).metadata();
    expect(m.format).toBe("jpeg");
    expect(m.width).toBe(600);
  });
  it("returns the same bytes when already small", async () => {
    const small = await make(300, 200, "png");
    expect(await shrinkLogo(small, "png", 600)).toBe(small);
  });
  it("returns the input when it is not an image", async () => {
    const junk = Buffer.from("not an image");
    expect(await shrinkLogo(junk, "png", 600)).toBe(junk);
  });
});
