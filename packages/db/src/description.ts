import { filterXSS } from "xss";

import { companyLogoUrl } from "./company-logo";

/**
 * Keeps only the formatting the job editor offers. Run it before saving and
 * again before rendering: the result is inserted as HTML on the seeker site.
 */
export function sanitizeDescription(html: string): string {
  return filterXSS(html.replace(/<(\/?)h[1-6]\b/gi, "<$1h3"), {
    whiteList: {
      a: ["href"],
      br: [],
      em: [],
      h3: [],
      img: ["src", "alt"],
      li: [],
      ol: [],
      p: [],
      strong: [],
      ul: [],
    },
    stripIgnoreTag: true,
    stripIgnoreTagBody: ["script", "style"],
    safeAttrValue: (tag, name, value) => {
      const text = value.trim();
      if (tag === "a")
        return /^(https?:\/\/|mailto:)/i.test(text) ? quote(text) : "";
      // Only images uploaded to our own bucket, never remote or base64 ones.
      if (name === "src") return companyLogoUrl(text.replace(/^\//, "")) ?? "";
      return quote(text);
    },
  })
    .replace(/<img(?! src="\/)[^>]*>/g, "")
    .replaceAll("<a href>", "<a>")
    .replaceAll("<a ", '<a target="_blank" rel="noopener nofollow" ');
}

const quote = (value: string) =>
  value
    .replace(/&(?!(?:amp|quot|lt|gt|#39);)/g, "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

/** The words of a description, one block per line, for length checks and search. */
export function descriptionText(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/(?:p|h3|li)>/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:nbsp|lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity])
    .trim();
}

/** Plain text as editor HTML, one paragraph per line. */
export const textToDescription = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => `<p>${quote(line.trim())}</p>`)
    .join("");
