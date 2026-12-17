import { Alert, Button, Divider, Form, Input, Space, Typography } from "antd";
import { useEffect, useState } from "react";
import { Link, redirect, useFetcher, useSearchParams } from "react-router";

import { Star } from "../components/site-header";
import { DEFAULT_LANG, isLang, useLang, useT, type MessageKey } from "../i18n";
import { API_ERROR_CODES, type ApiErrorCode } from "../lib/http/api-result";
import { sanitizeRedirectTo } from "../lib/http/redirect";
import type { Route } from "./+types/login";
import type { action as sendCodeAction } from "./api/auth/send-code";
import type { action as verifyAction } from "./api/auth/verify";

const ERROR_MESSAGE_KEYS: Record<ApiErrorCode, MessageKey> = {
  [API_ERROR_CODES.INVALID_EMAIL]: "pleaseEnterAValidEmailAddress",
  [API_ERROR_CODES.INVALID_CODE]: "wrongCode",
  [API_ERROR_CODES.RATE_LIMITED]: "tryAgainLater",
  [API_ERROR_CODES.EMAIL_SEND_FAILED]: "somethingWentWrong",
  [API_ERROR_CODES.OTP_EXPIRED]: "codeExpired",
  [API_ERROR_CODES.OTP_INVALID]: "wrongCode",
  [API_ERROR_CODES.OTP_TOO_MANY_ATTEMPTS]: "tooManyAttempts",
  [API_ERROR_CODES.UNAUTHORIZED]: "somethingWentWrong",
  [API_ERROR_CODES.VALIDATION_FAILED]: "somethingWentWrong",
  [API_ERROR_CODES.NOT_FOUND]: "somethingWentWrong",
  [API_ERROR_CODES.VERSION_CONFLICT]: "somethingWentWrong",
  [API_ERROR_CODES.METHOD_NOT_ALLOWED]: "somethingWentWrong",
  [API_ERROR_CODES.INTERNAL_ERROR]: "somethingWentWrong",
};

export async function clientLoader({ params, url }: Route.ClientLoaderArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  try {
    const response = await fetch("/api/auth/session", {
      credentials: "same-origin",
    });
    if (response.ok) {
      const data = (await response.json()) as { authenticated?: boolean };
      if (data.authenticated) {
        const redirectTo = url.searchParams.get("redirectTo");
        throw redirect(sanitizeRedirectTo(redirectTo, `/${lang}`));
      }
    }
  } catch (error) {
    if (error instanceof Response) throw error;
  }
  return null;
}
clientLoader.hydrate = true as const;

export default function Login() {
  const t = useT();
  const lang = useLang();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [cooldownAnchorMs, setCooldownAnchorMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const sendFetcher = useFetcher<typeof sendCodeAction>();
  const verifyFetcher = useFetcher<typeof verifyAction>();

  const isSending = sendFetcher.state !== "idle";
  const isVerifying = verifyFetcher.state !== "idle";

  const cooldownDurationSeconds =
    sendFetcher.data?.ok === true
      ? sendFetcher.data.cooldownSeconds
      : sendFetcher.data?.ok === false
        ? (sendFetcher.data.retryAfterSeconds ?? 0)
        : 0;

  const cooldownRemaining =
    cooldownAnchorMs !== null && cooldownDurationSeconds > 0
      ? Math.max(
          0,
          Math.ceil(
            (cooldownAnchorMs + cooldownDurationSeconds * 1000 - nowMs) / 1000,
          ),
        )
      : 0;

  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownRemaining]);

  const trimmedEmail = email.trim();
  const canSendCode =
    trimmedEmail.length > 0 && !isSending && cooldownRemaining === 0;
  const canSubmit =
    trimmedEmail.length > 0 && code.length === 6 && !isVerifying;

  const activeError =
    verifyFetcher.data && !verifyFetcher.data.ok
      ? verifyFetcher.data.code
      : sendFetcher.data && !sendFetcher.data.ok
        ? sendFetcher.data.code
        : null;

  const handleSendCode = () => {
    if (!canSendCode) return;
    const now = Date.now();
    setCooldownAnchorMs(now);
    setNowMs(now);
    sendFetcher.submit(
      { email: trimmedEmail, lang },
      { method: "post", action: "/api/auth/send-code" },
    );
  };

  const handleVerify = () => {
    if (!canSubmit) return;
    const redirectTo = searchParams.get("redirectTo");
    verifyFetcher.submit(
      { email: trimmedEmail, code, lang, ...(redirectTo && { redirectTo }) },
      { method: "post", action: "/api/auth/verify" },
    );
  };

  return (
    <div className="hero-wash wash-full">
      <main className="mx-auto grid fill-screen max-w-[1000px] content-center gap-6 px-5 py-10 md:grid-cols-[3fr_2fr]">
        <section className="rounded-2xl bg-white p-6 md:p-8">
          <Typography.Title
            id="login-title"
            level={1}
            className="!text-3xl !font-bold !tracking-tight"
          >
            {t("welcomeBack")}
          </Typography.Title>
          <Typography.Paragraph type="secondary">
            {t("logInToContinueYourJobSearch")}
          </Typography.Paragraph>

          <Form layout="vertical" onFinish={handleVerify}>
            <Form.Item htmlFor="login-contact" label={t("emailAddress")}>
              <Input
                id="login-contact"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={100}
                size="large"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Form.Item>
            <Form.Item label={t("verificationCode")} htmlFor="login-code">
              <Space.Compact block size="large">
                <Input
                  id="login-code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, ""))
                  }
                  size="large"
                />
                <Button
                  aria-label={
                    cooldownRemaining > 0
                      ? t("resendCodeInSecondsS", {
                          seconds: cooldownRemaining,
                        })
                      : undefined
                  }
                  disabled={!canSendCode}
                  loading={isSending}
                  onClick={handleSendCode}
                  size="large"
                >
                  {cooldownRemaining > 0
                    ? `${cooldownRemaining}s`
                    : t("sendCode")}
                </Button>
              </Space.Compact>
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              disabled={!canSubmit}
              loading={isVerifying}
            >
              {t("logIn")}
            </Button>
            <Space orientation="vertical" className="mt-3 w-full">
              {sendFetcher.data?.ok && (
                <Alert
                  type="success"
                  role="status"
                  title={t("verificationCodeSent")}
                />
              )}
              {activeError && (
                <Alert
                  type="error"
                  role="alert"
                  title={t(ERROR_MESSAGE_KEYS[activeError])}
                />
              )}
            </Space>
          </Form>
          <Divider plain>{t("or")}</Divider>
          <Link to={`/${lang}`}>{t("continueAsGuest")}</Link>
        </section>
        <aside
          className="relative flex flex-col gap-3 overflow-hidden rounded-2xl bg-navy p-6 text-white md:p-8"
          style={{
            backgroundImage:
              "radial-gradient(70% 60% at 100% 0%, rgba(37,99,235,0.55), transparent 70%), radial-gradient(60% 50% at 0% 100%, rgba(239,59,45,0.25), transparent 70%)",
          }}
        >
          <Star className="pointer-events-none absolute -right-16 -bottom-16 h-72 w-72 text-white/[0.06]" />
          <img src="/logo.png" alt="" className="relative mb-2 h-11 w-11" />
          <h2 className="relative m-0 text-3xl leading-tight font-bold tracking-tight">
            {t("yourNextJobStartsHere")}
          </h2>
          <p className="relative m-0 text-white/90">
            {t(
              "openingsFromVerifiedEmployersAcrossIndonesiaForEveryStepOfYourCareer",
            )}
          </p>
          <p className="relative m-0 mt-auto rounded-xl bg-white/10 p-4 text-sm">
            {t("newHereLoggingInWithYourEmailCreatesYourAccount")}
          </p>
        </aside>
      </main>
    </div>
  );
}
