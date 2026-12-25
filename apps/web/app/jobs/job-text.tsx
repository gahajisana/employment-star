import { useEffect, useId, useRef, useState } from "react";

import { type Lang, useT } from "../i18n";

const COLLAPSED_HEIGHT = 600;

/** Long job text, collapsed. `html` must come from sanitizeDescription. */
export function JobText({
  text = "",
  html,
  lang = "id",
}: {
  text?: string;
  html?: string;
  lang?: Lang;
}) {
  const t = useT();
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const element = content.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollHeight > COLLAPSED_HEIGHT);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, html]);

  return (
    <>
      <div
        id={id}
        className="overflow-hidden"
        style={{
          maxHeight: overflows && !expanded ? COLLAPSED_HEIGHT : undefined,
        }}
      >
        <div ref={content} className="wrap-break-word">
          {html ? (
            <div
              className="space-y-3 [&_a]:text-[#1D5DD8] [&_a]:underline [&_h3]:m-0 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-ink [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_ol]:m-0 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:m-0 [&_ul]:m-0 [&_ul]:list-disc [&_ul]:pl-6"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <p lang={lang} className="m-0 whitespace-pre-wrap">
              {text}
            </p>
          )}
        </div>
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
