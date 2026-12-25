import { env } from "cloudflare:workers";
import { Alert, ConfigProvider } from "antd";
import { Link, data, redirect } from "react-router";

import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import { getResume, saveSection } from "../resume/resume.server";
import { isSectionId } from "../resume/sections";
import { SECTION_IDS, isListSection } from "../resume/types";
import { ListSectionEditor } from "../resume/ui/list-section-editor";
import { Accent } from "../resume/ui/editorial";
import { eyebrow } from "../resume/ui/editorial-classes";
import { ObjectSectionEditor } from "../resume/ui/object-section-editor";
import { parseBaseVersion } from "../resume/version-number";
import type { Route } from "./+types/cv-editor.$section";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const section = isSectionId(params.section)
    ? translate(lang, params.section)
    : "";
  return [{ title: section }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  if (!isSectionId(params.section)) throw new Response(null, { status: 404 });
  const { content, version } = await getResume(createDb(env.DB), user.id);
  return { section: params.section, value: content[params.section], version };
}

export async function action({ request, params, url }: Route.ActionArgs) {
  const user = await requirePageUser(request, params.lang, url);
  if (!isSectionId(params.section)) throw new Response(null, { status: 404 });
  const bad = () =>
    data(
      { errors: { form: { key: "somethingWentWrong" as const } } },
      { status: 400 },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad();
  }
  const baseVersion = parseBaseVersion(form.get("baseVersion"));
  const intent = form.get("intent");
  let input: unknown;
  try {
    if (intent === "clear") input = null;
    else if (intent === "save") input = JSON.parse(String(form.get("data")));
  } catch {
    input = undefined;
  }
  // Only "clear" may send null; a save of null must not wipe a section.
  if (
    baseVersion === null ||
    input === undefined ||
    (input === null && intent !== "clear")
  )
    return bad();
  const result = await saveSection(
    createDb(env.DB),
    user.id,
    params.section,
    input,
    baseVersion,
  );
  if (result.ok) {
    // Save moves on to the next section; clear stays on this one.
    const next = SECTION_IDS[SECTION_IDS.indexOf(params.section) + 1];
    const to = intent === "clear" ? params.section : next;
    return redirect(`/${params.lang}/cv-editor${to ? `/${to}` : ""}`);
  }
  if (result.status === 400)
    return data({ errors: result.errors }, { status: 400 });
  if (result.status === 409)
    return data({ conflict: true as const }, { status: 409 });
  throw new Response(null, { status: 404 });
}

export default function SectionEditor({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { section, value, version } = loaderData;
  const t = useT();
  const lang = useLang();
  const shared = {
    baseVersion: version,
    serverErrors:
      actionData && "errors" in actionData ? actionData.errors : undefined,
    conflict: !!actionData && "conflict" in actionData,
  };

  const index = SECTION_IDS.indexOf(section);
  const prev = SECTION_IDS[index - 1];
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1E3A8A",
          colorLink: "#1E3A8A",
          borderRadius: 10,
          controlHeight: 40,
        },
        components: { Button: { controlHeight: 36 } },
      }}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className={eyebrow}>
            {pad(index + 1)} / {pad(SECTION_IDS.length)}
          </span>
          <h2 className="m-0 font-[family-name:var(--font-display)] text-[28px] leading-tight font-bold tracking-[-0.02em]">
            <Accent text={t(section)} />
          </h2>
        </div>
        {shared.conflict && (
          <Alert
            type="warning"
            showIcon
            title={t("thisCvWasChangedInAnotherTabReloadToContinue")}
          />
        )}
        {isListSection(section) ? (
          <ListSectionEditor
            key={section}
            {...shared}
            section={section}
            value={value as { entries: never[]; none: boolean }}
          />
        ) : (
          <ObjectSectionEditor
            key={section}
            {...shared}
            section={section}
            value={value as object | null}
          />
        )}
        {prev && (
          <Link
            to={`/${lang}/cv-editor/${prev}`}
            className="self-start text-sm font-semibold text-[#64748B] no-underline hover:text-ink"
          >
            ← {pad(index)} {t(prev)}
          </Link>
        )}
      </div>
    </ConfigProvider>
  );
}
