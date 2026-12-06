/** Section header gradients (white text, all above 4.5:1): violet, blue, orange, repeating. */
export const SECTION_HEADS = [
  "linear-gradient(110deg, #6d28d9, #2563eb)",
  "linear-gradient(110deg, #0369a1, #2563eb)",
  "linear-gradient(110deg, #c2410c, #be185d)",
] as const;

export const headFor = (i: number) => SECTION_HEADS[i % SECTION_HEADS.length];
