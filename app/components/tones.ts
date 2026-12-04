/** Accent pairs (soft background + strong text) so lists are not one flat blue. */
export const TONES = [
  "bg-brand-soft text-brand",
  "bg-accent-soft text-accent-ink",
  "bg-[#EDF1F3] text-[#3A5263]",
  "bg-navy text-accent",
];

/** Same name, same colour, on every render and page. */
export const toneFor = (name: string) =>
  TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
