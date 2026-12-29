import { useEffect, useRef, useState } from "react";

import { translator, useLang } from "./i18n";

// Indonesian labels of the editor; English ships with it.
const ID_LABELS = {
  common: { ok: "Simpan", delete: "Hapus", enter: "Baris baru" },
  header: { title: "Judul", text: "Teks" },
  textStyle: { bold: "Tebal", italic: "Miring" },
  listModule: { unOrderedList: "Daftar poin", orderedList: "Daftar bernomor" },
  link: {
    insert: "Tautan",
    text: "Teks tautan",
    url: "Alamat tautan",
    unLink: "Hapus tautan",
    edit: "Ubah tautan",
    view: "Buka tautan",
  },
  image: { delete: "Hapus gambar" },
  uploadImgModule: {
    uploadImage: "Unggah gambar",
    uploadError: "{{fileName}} gagal diunggah",
  },
};

const TOOLBAR = [
  "header3",
  "bold",
  "italic",
  "bulletedList",
  "numberedList",
  "insertLink",
  "uploadImage",
];

async function upload(file: File): Promise<string | null> {
  const body = new FormData();
  body.set("image", file);
  const response = await fetch("/position-images", { method: "POST", body });
  if (!response.ok) return null;
  return ((await response.json()) as { url: string | null }).url;
}

/** wangEditor needs the browser, so it loads after the page does. */
export function RichTextEditor({
  value,
  label,
  invalid,
  onChange,
}: {
  value: string;
  label: string;
  invalid: boolean;
  onChange: (html: string) => void;
}) {
  const lang = useLang();
  const toolbar = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const latest = useRef({ value, onChange });
  const [error, setError] = useState<"loadFailed" | "imageFailed" | null>(null);
  const t = translator(lang);

  useEffect(() => {
    latest.current = { value, onChange };
  });

  useEffect(() => {
    // Keeps the editor out of the server bundle.
    if (import.meta.env.SSR) return;
    const [bar, box] = [toolbar.current, area.current];
    if (!bar || !box) return;
    let stopped = false;
    let destroy = () => {};
    void Promise.all([
      import("@wangeditor/editor"),
      import("@wangeditor/editor/dist/css/style.css"),
    ])
      .then(([wang]) => {
        if (stopped) return;
        wang.i18nAddResources("id", ID_LABELS);
        wang.i18nChangeLanguage(lang);
        let html = "";
        const editor = wang.createEditor({
          selector: box,
          html: latest.current.value,
          config: {
            autoFocus: false,
            scroll: false,
            hoverbarKeys: {
              link: { menuKeys: ["editLink", "unLink", "viewLink"] },
              image: { menuKeys: ["deleteImage"] },
              text: { menuKeys: [] },
            },
            MENU_CONF: {
              uploadImage: {
                allowedFileTypes: ["image/jpeg", "image/png", "image/webp"],
                customUpload: async (
                  file: File,
                  insert: (url: string, alt: string, href: string) => void,
                ) => {
                  const url = await upload(file).catch(() => null);
                  setError(url ? null : "imageFailed");
                  if (url) insert(url, file.name, "");
                },
              },
            },
            // It also fires when only the cursor moves.
            onChange: (changed) => {
              const next = changed.getHtml();
              if (next === html) return;
              html = next;
              latest.current.onChange(next);
            },
          },
        });
        html = editor.getHtml();
        const tools = wang.createToolbar({
          editor,
          selector: bar,
          config: { toolbarKeys: TOOLBAR },
        });
        // The buttons appear later and only have a tooltip.
        const observer = new MutationObserver(() => {
          for (const button of bar.querySelectorAll("button"))
            button.ariaLabel = button.dataset.tooltip ?? "";
        });
        observer.observe(bar, { childList: true, subtree: true });
        const text = box.querySelector("[contenteditable]");
        text?.setAttribute("role", "textbox");
        text?.setAttribute("aria-multiline", "true");
        text?.setAttribute("aria-label", label);
        destroy = () => {
          observer.disconnect();
          tools.destroy();
          editor.destroy();
        };
      })
      .catch((reason: unknown) => {
        console.error("Could not load the editor", reason);
        setError("loadFailed");
      });
    return () => {
      stopped = true;
      destroy();
      bar.replaceChildren();
      box.replaceChildren();
    };
  }, [lang, label]);

  return (
    <>
      {/* The editor's own buttons and link box must not submit our form. */}
      <div
        className="editor"
        data-invalid={invalid || undefined}
        onClick={(e) => {
          if ((e.target as Element).closest("button")) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement)
            e.preventDefault();
        }}
      >
        <div ref={toolbar} />
        <div ref={area} className="editor-area" />
      </div>
      {error ? (
        <small className="error" role="alert">
          {t(error)}
        </small>
      ) : null}
    </>
  );
}
