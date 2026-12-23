import { env } from "cloudflare:workers";
import { Alert, Button, ConfigProvider, Popconfirm, Tag } from "antd";
import { Link, data, redirect, useFetcher } from "react-router";

import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import {
  getResume,
  listVersions,
  restoreVersion,
} from "../resume/resume.server";
import { changeLabel } from "../resume/ui/change-label";
import { formatVersionDate } from "../resume/ui/format-date";
import { isConflict } from "../resume/ui/restore-fetcher";
import { parseBaseVersion, parseVersionNumber } from "../resume/version-number";
import type { Route } from "./+types/cv-editor.history";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "versionHistory") }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const db = createDb(env.DB);
  const [versions, { version }] = await Promise.all([
    listVersions(db, user.id, 10),
    getResume(db, user.id),
  ]);
  return { versions, current: version };
}

export async function action({ request, params, url }: Route.ActionArgs) {
  const user = await requirePageUser(request, params.lang, url);
  let number: number | null = null;
  let baseVersion: number | null = null;
  try {
    const form = await request.formData();
    if (form.get("intent") === "restore") {
      number = parseVersionNumber(String(form.get("number")));
      baseVersion = parseBaseVersion(form.get("baseVersion"));
    }
  } catch {
    // fall through to 400
  }
  if (number === null || baseVersion === null)
    return data(
      { errors: { form: { key: "somethingWentWrong" as const } } },
      { status: 400 },
    );
  const result = await restoreVersion(
    createDb(env.DB),
    user.id,
    number,
    baseVersion,
  );
  if (result.ok) return redirect(`/${params.lang}/cv-editor/history`);
  if (result.status === 409)
    return data({ conflict: true as const }, { status: 409 });
  throw new Response(null, { status: 404 });
}

export default function CvHistory({ loaderData }: Route.ComponentProps) {
  const { versions, current } = loaderData;
  const t = useT();
  const lang = useLang();
  const fetcher = useFetcher<typeof action>();
  const conflict = isConflict(fetcher);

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
          {t("versionHistory")}
        </h1>
        {conflict && (
          <Alert
            type="warning"
            showIcon
            title={t("thisCvWasChangedInAnotherTabReloadToContinue")}
          />
        )}
        {versions.length === 0 ? (
          <p className="m-0 text-[#6B7280]">{t("noVersionsYet")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {versions.map((v) => (
              <li
                key={v.number}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-white p-4"
              >
                <div className="flex flex-col gap-0.5">
                  <strong>{t("versionNumber", { number: v.number })}</strong>
                  <span>{changeLabel(v.change, t)}</span>
                  <span className="text-sm text-[#6B7280]">
                    {formatVersionDate(v.createdAt, lang)} · {v.completeness}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {v.number === current ? (
                    <Tag color="red" className="m-0">
                      {t("currentVersion")}
                    </Tag>
                  ) : (
                    <Popconfirm
                      title={t("restoreThisVersion")}
                      okText={t("restore")}
                      cancelText={t("cancel")}
                      onConfirm={() =>
                        fetcher.submit(
                          {
                            intent: "restore",
                            number: String(v.number),
                            baseVersion: String(current),
                          },
                          { method: "post" },
                        )
                      }
                    >
                      <Button disabled={conflict}>{t("restore")}</Button>
                    </Popconfirm>
                  )}
                  <Link to={`/${lang}/cv-editor/history/${v.number}`}>
                    <Button>{t("view")}</Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </ConfigProvider>
  );
}
