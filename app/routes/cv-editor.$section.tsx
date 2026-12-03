import { env } from "cloudflare:workers";
import { Alert, ConfigProvider } from "antd";
import { Link, data, redirect } from "react-router";

import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import { getResume, saveSection } from "../resume/resume.server";
import { isSectionId } from "../resume/sections";
import { isListSection } from "../resume/types";
import { ListSectionEditor } from "../resume/ui/list-section-editor";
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

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang);
  if (!isSectionId(params.section)) throw new Response(null, { status: 404 });
  const { content, version } = await getResume(createDb(env.DB), user.id);
  return { section: params.section, value: content[params.section], version };
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requirePageUser(request, params.lang);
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
  if (result.ok) return redirect(`/${params.lang}/cv-editor`);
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

  return (
    <ConfigProvider
      theme={{
        token: { colorPrimary: "#E8392B", borderRadius: 12, controlHeight: 44 },
      }}
    >
      <main className="mx-auto flex max-w-[860px] flex-col gap-6 px-5 py-10 text-[#1F2937]">
        <Link
          to={`/${lang}/cv-editor`}
          className="text-sm font-bold text-[#374151] no-underline"
        >
          {t("backToCv")}
        </Link>
        <h1 className="m-0 text-2xl font-extrabold tracking-tight">
          {t(section)}
        </h1>
        {shared.conflict && (
          <Alert
            type="warning"
            showIcon
            title={t("thisCvWasChangedInAnotherTabReloadToContinue")}
          />
        )}
        <div className="rounded-[20px] bg-white p-6 md:p-8">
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
        </div>
      </main>
    </ConfigProvider>
  );
}
