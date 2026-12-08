// Shared bits of the CV editor, in the site's look (see app.css tokens).

/** Last word in the italic serif accent, as in the home headings. */
export function Accent({ text }: { text: string }) {
  const cut = text.lastIndexOf(" ") + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="font-serif font-normal tracking-[-0.01em] text-[#1E3A8A] italic">
        {text.slice(cut)}
      </span>
    </>
  );
}

export function ArrowIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
