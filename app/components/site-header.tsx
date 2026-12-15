import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router";

import { type MessageKey, useLang, useT } from "../i18n";
import { LanguageSwitcher } from "../i18n/language-switcher";

// `signedIn`: only shown after login (private pages, F04).
const NAV: { path: string; key: MessageKey; signedIn?: boolean }[] = [
  { path: "", key: "home" },
  { path: "/jobs", key: "jobs" },
  { path: "/companies", key: "companies" },
  { path: "/classes", key: "careerClasses" },
  { path: "/cv-editor", key: "cvEditor" },
  { path: "/messages", key: "messages", signedIn: true },
];

const STAR_PATH =
  "M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.5 6.6-.8z";

export function Star({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      className={`flex items-center gap-2 text-[15px] font-extrabold sm:gap-2.5 tracking-[-0.02em] whitespace-nowrap sm:text-[18px] ${
        inverted ? "text-white" : "text-navy"
      }`}
    >
      <img
        src="/logo.png"
        alt=""
        width={34}
        height={34}
        className="h-7 w-7 sm:h-[34px] sm:w-[34px]"
      />
      <span>
        Employment {/* Same italic serif as the Home headline accent. */}
        <span
          className={`font-serif text-[1.2em] font-normal tracking-normal italic ${
            inverted ? "text-[#8FB3FF]" : "text-brand"
          }`}
        >
          Star
        </span>
      </span>
    </span>
  );
}

/** Lets the page's hero wash run up behind the header (see .hero-wash in app.css). */
function measureHeader(header: HTMLElement | null) {
  if (!header || typeof ResizeObserver === "undefined") return;
  const observer = new ResizeObserver(() =>
    document.documentElement.style.setProperty(
      "--header-height",
      `${header.offsetHeight}px`,
    ),
  );
  observer.observe(header);
  return () => observer.disconnect();
}

export function SiteHeader({
  email,
  unreadMessages,
}: {
  email: string | null;
  unreadMessages: number;
}) {
  const lang = useLang();
  const t = useT();
  const base = `/${lang}`;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      ref={measureHeader}
      data-scrolled={scrolled || undefined}
      className={`site-header sticky top-0 z-20 border-0 border-b border-solid border-[#EEF0F5] bg-white/90 backdrop-blur-xl transition-[box-shadow,background-color] duration-300 ${
        scrolled ? "shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)]" : ""
      }`}
    >
      <div className="page-wrap flex flex-wrap items-center gap-x-3 px-gutter pt-3 sm:gap-x-6 lg:h-[68px] lg:flex-nowrap lg:pt-0">
        <Link to={base} className="group no-underline" aria-label={t("home")}>
          <Logo />
        </Link>

        <nav
          aria-label={t("menu")}
          className="order-last -mx-gutter flex w-[calc(100%+2*var(--spacing-gutter))] gap-7 overflow-x-auto px-gutter lg:order-none lg:mx-0 lg:ml-4 lg:w-auto lg:overflow-visible lg:px-0 [scrollbar-width:none]"
        >
          {NAV.filter((n) => email || !n.signedIn).map(({ path, key }) => (
            <NavLink
              key={key}
              to={base + path}
              end={path === ""}
              aria-label={
                key === "messages" && unreadMessages > 0
                  ? `${t(key)}, ${unreadMessages} ${t("unread")}`
                  : undefined
              }
              className={({ isActive }) =>
                `nav-link my-3 text-sm whitespace-nowrap no-underline lg:my-0 ${
                  isActive
                    ? "font-semibold text-ink"
                    : "font-medium text-[#475569] hover:text-ink"
                }`
              }
            >
              {t(key)}
              {key === "messages" && unreadMessages > 0 && (
                <span
                  aria-hidden="true"
                  className="ml-1.5 inline-block min-w-5 rounded-full bg-accent-ink px-1.5 text-center align-middle text-xs leading-5 font-bold text-white"
                >
                  {unreadMessages}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          {email ? (
            <Link
              to={`${base}/profile`}
              aria-label={t("myProfile")}
              title={email}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-sm font-bold text-white no-underline ring-brand/40 hover:ring-2"
            >
              {email[0].toUpperCase()}
            </Link>
          ) : (
            <Link
              to={`${base}/login`}
              className="press rounded-lg bg-brand px-4 py-2 text-sm font-semibold whitespace-nowrap text-white no-underline hover:bg-brand-dark sm:px-5 sm:py-2.5"
            >
              {t("logIn")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ email }: { email: string | null }) {
  const lang = useLang();
  const t = useT();
  const links = NAV.slice(1).filter((n) => email || !n.signedIn);
  return (
    <footer className="bg-navy-deep text-white">
      <div className="page-wrap grid gap-10 px-gutter py-14 md:grid-cols-[1.3fr_2fr]">
        <div className="flex max-w-sm flex-col gap-4">
          <Logo inverted />
          <p className="m-0 text-sm leading-relaxed text-white/70">
            {t(
              "openingsFromVerifiedEmployersAcrossIndonesiaForEveryStepOfYourCareer",
            )}
          </p>
        </div>
        <nav aria-label={t("menu")} className="flex flex-col gap-4">
          <span className="text-base font-semibold">Employment Star</span>
          <div className="grid grid-cols-2 gap-x-10 gap-y-3 sm:grid-cols-3">
            {links.map(({ path, key }) => (
              <Link
                key={key}
                to={`/${lang}${path}`}
                className="text-sm text-white/70 no-underline hover:text-white"
              >
                {t(key)}
              </Link>
            ))}
          </div>
        </nav>
      </div>
      <div className="border-0 border-t border-solid border-white/10">
        <p className="m-0 px-gutter py-6 text-center text-xs text-white/60">
          © {new Date().getFullYear()} Employment Star. {t("allRightsReserved")}
        </p>
      </div>
    </footer>
  );
}
