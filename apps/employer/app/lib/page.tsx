import { useRef, type ReactNode } from "react";
import {
  isRouteErrorResponse,
  Link,
  useFetcher,
  useLocation,
  useNavigation,
  useRouteError,
} from "react-router";

import type { MessageKey } from "./i18n";
import { translator, useLang } from "./i18n";
import { REASON_MAX, TONE } from "./labels";
import { type Account, Topbar } from "./topbar";

export function Page({
  account,
  children,
}: {
  account?: Account;
  children: ReactNode;
}) {
  const t = translator(useLang());
  const loading = useNavigation().state === "loading";
  return (
    <main className="shell shell-wide" aria-busy={loading}>
      <Topbar account={account} />
      <p className="loading" role="status">
        {loading ? t("loading") : ""}
      </p>
      {children}
    </main>
  );
}

export function PageErrorBoundary() {
  const error = useRouteError();
  const t = translator(useLang());
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <Page>
      <section className="card empty" role="alert">
        <p>{t(missing ? "notFound" : "loadFailed")}</p>
        {missing ? null : (
          <a href="" className="button ghost">
            {t("tryAgain")}
          </a>
        )}
      </section>
    </Page>
  );
}

export function Initials({ name }: { name: string }) {
  const words = name.split(" ").filter(Boolean);
  return (
    <div className="initials" aria-hidden="true">
      {[words[0], words.length > 1 ? words[words.length - 1] : ""]
        .map((word) => [...(word ?? "")][0] ?? "")
        .join("")
        .toUpperCase()}
    </div>
  );
}

export function Badge({
  value,
  label = value,
}: {
  value: keyof typeof TONE;
  label?: MessageKey;
}) {
  const t = translator(useLang());
  return <span className={`tag tag-${TONE[value]}`}>{t(label)}</span>;
}

export function Pager({ page, pages }: { page: number; pages: number }) {
  const t = translator(useLang());
  const { search } = useLocation();
  if (pages === 1) return null;
  const to = (target: number) => {
    const params = new URLSearchParams(search);
    params.set("page", String(target));
    params.delete("done");
    return `?${params}`;
  };
  return (
    <nav className="pager" aria-label={t("pages")}>
      {page > 1 ? (
        <Link className="button ghost" to={to(page - 1)}>
          {t("previous")}
        </Link>
      ) : null}
      <span>{t("pageOf", { page, pages })}</span>
      {page < pages ? (
        <Link className="button ghost" to={to(page + 1)}>
          {t("next")}
        </Link>
      ) : null}
    </nav>
  );
}

/** A button that asks for confirmation, then posts `fields` to `action` (default: this page). */
export function ConfirmButton({
  action,
  fields,
  label,
  ariaLabel,
  title,
  confirm,
  danger = false,
  disabled = false,
  children,
}: {
  action?: string;
  fields: Record<string, string>;
  label: string;
  ariaLabel?: string;
  title: string;
  confirm: string;
  danger?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const t = translator(useLang());
  const dialog = useRef<HTMLDialogElement>(null);
  const fetcher = useFetcher<{ error?: MessageKey }>();
  const busy = fetcher.state !== "idle";
  const tone = danger ? "danger" : "primary";
  return (
    <>
      <button
        type="button"
        className={tone}
        aria-label={ariaLabel}
        disabled={busy || disabled}
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      {fetcher.data?.error && !busy ? (
        <p className="banner banner-error" role="alert">
          {t(fetcher.data.error)}
        </p>
      ) : null}
      <dialog ref={dialog} aria-label={title}>
        <h2>{title}</h2>
        <fetcher.Form
          method="post"
          action={action}
          onSubmit={() => dialog.current?.close()}
        >
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {children}
          <div className="actions end">
            <button
              type="button"
              className="ghost"
              onClick={() => dialog.current?.close()}
            >
              {t("cancel")}
            </button>
            <button type="submit" className={tone}>
              {confirm}
            </button>
          </div>
        </fetcher.Form>
      </dialog>
    </>
  );
}

export function RejectButton({ id, name }: { id: string; name: string }) {
  const lang = useLang();
  const t = translator(lang);
  return (
    <ConfirmButton
      action={`/${lang}/resumes/${id}`}
      fields={{ intent: "reject" }}
      danger
      label={t("markUnsuitable")}
      ariaLabel={t("markNameUnsuitable", { name })}
      title={t("markUnsuitableTitle")}
      confirm={t("markUnsuitable")}
    >
      <p>{t("markUnsuitableBody", { name })}</p>
      <label className="field">
        <span>{t("reasonOptional")}</span>
        <textarea
          name="reason"
          rows={4}
          maxLength={REASON_MAX}
          placeholder={t("reasonHint")}
        />
      </label>
    </ConfirmButton>
  );
}
