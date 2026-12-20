import { describe, expect, it } from "vitest";
import { customerFormSchema } from "@/modules/customers/schema";
import { noteToPlain } from "@/lib/note-html";

const parse = (notes: string) => {
  const r = customerFormSchema.safeParse({ first_name: "Ana", notes });
  if (!r.success) throw new Error("invalid");
  return r.data.notes;
};

describe("customer instructions (notes)", () => {
  it("keeps plain text as plain text with the usual tidy-up", () => {
    expect(parse("has ladder. dogs in backyard")).toBe("Has ladder. Dogs in backyard");
  });
  it("keeps allowed rich formatting", () => {
    expect(parse("<p>Use <b>side</b> door</p><ul><li>one</li></ul>")).toBe("<p>Use <b>side</b> door</p><ul><li>one</li></ul>");
  });
  it("strips scripts, attributes and unknown tags", () => {
    const out = parse('<p onclick="x()">Hi</p><script>alert(1)</script><img src=x onerror=y>')!;
    expect(out).toBe("<p>Hi</p>");
    expect(out).not.toMatch(/script|onclick|onerror|<img/i);
  });
  it("treats an empty rich note as no note", () => {
    expect(parse("<p><br></p>")).toBeNull();
    expect(parse("")).toBeNull();
  });
  it("rejects content over 5000 characters", () => {
    expect(() => parse(`<p>${"a".repeat(5001)}</p>`)).toThrow();
  });
  it("converts rich text back to plain text keeping line breaks", () => {
    expect(noteToPlain("<p>One</p><p>Two<br>three</p>")).toBe("One\nTwo\nthree");
  });
});
