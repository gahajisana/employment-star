import { useEffect, useId, useRef, useState } from "react";

import { type Lang, useT } from "../i18n";

const COLLAPSED_HEIGHT = 600;

export function JobText({ text, lang = "id" }: { text: string; lang?: Lang }) {
  const t = useT();
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const element = paragraph.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollHeight > COLLAPSED_HEIGHT);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  return (
    <>
      <div
        id={id}
        className="overflow-hidden"
        style={{
          maxHeight: overflows && !expanded ? COLLAPSED_HEIGHT : undefined,
        }}
      >
        <p
          ref={paragraph}
          lang={lang}
          className="m-0 whitespace-pre-wrap wrap-break-word"
        >
          {text}
        </p>
      </div>
      {overflows && (
        <button
          type="button"
          aria-controls={id}
          aria-expanded={expanded}
          className="mt-1 text-sm font-bold text-[#1D5DD8] hover:underline"
          onClick={() => setExpanded(!expanded)}
        >
          {t(expanded ? "showLess" : "showMore")}
        </button>
      )}
    </>
  );
}
