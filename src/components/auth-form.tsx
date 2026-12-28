"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  CircleCheck,
  TriangleAlert,
} from "lucide-react";
import {
  signUpSchema,
  signInSchema,
  forgotSchema,
  resetSchema,
  authResultSchema,
} from "@/lib/contracts";
import { mutate } from "@/lib/client-api";

export type AuthMode = "login" | "signup" | "forgot" | "reset";
const actions = {
  login: "sign-in",
  signup: "sign-up",
  forgot: "forgot-password",
  reset: "reset-password",
};
const buttons = {
  login: "로그인",
  signup: "계정 만들기",
  forgot: "재설정 메일 받기",
  reset: "비밀번호 변경",
};

export function AuthForm({
  mode,
  available,
  next = "/workspace",
  initialMessage,
  initialError,
}: {
  mode: AuthMode;
  available: boolean;
  next?: string;
  initialMessage?: string;
  initialError?: string;
}) {
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(initialError || "");
  const [message, setMessage] = useState(initialMessage || "");
  const router = useRouter();
  const email = mode !== "reset";
  const password = mode !== "forgot";
  const confirm = mode === "signup" || mode === "reset";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !available) return;
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const emailValue = String(form.get("email") || "");
    const passwordValue = String(form.get("password") || "");
    if (confirm && passwordValue !== form.get("confirmation")) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    const schema =
      mode === "signup"
        ? signUpSchema
        : mode === "login"
          ? signInSchema
          : mode === "forgot"
            ? forgotSchema
            : resetSchema;
    const body =
      mode === "login"
        ? { email: emailValue, password: passwordValue, next }
        : mode === "signup"
          ? { email: emailValue, password: passwordValue }
          : mode === "forgot"
            ? { email: emailValue }
            : { password: passwordValue };
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "입력 내용을 확인해 주세요.");
      return;
    }
    setPending(true);
    try {
      const result = authResultSchema.parse(
        await mutate(`/api/v1/auth/${actions[mode]}`, parsed.data),
      );
      if ("redirectTo" in result) {
        router.replace(result.redirectTo);
        router.refresh();
      } else setMessage(result.message);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "요청을 처리하지 못했습니다.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form" aria-busy={pending}>
      {!available && (
        <div className="notice notice-warning" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>인증 서비스를 준비 중입니다. 잠시 후 다시 시도해 주세요.</span>
        </div>
      )}
      {error && (
        <div className="notice notice-error" role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="notice notice-success" role="status">
          <CircleCheck size={18} aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
      {email && (
        <div className="field">
          <label htmlFor="email">이메일</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            maxLength={254}
            disabled={pending}
          />
        </div>
      )}
      {password && (
        <div className="field">
          <div className="field-heading">
            <label htmlFor="password">
              {mode === "reset" ? "새 비밀번호" : "비밀번호"}
            </label>
            {mode === "login" && (
              <Link href="/forgot-password">비밀번호를 잊으셨나요?</Link>
            )}
          </div>
          <div className="password-field">
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={confirm ? 12 : 1}
              maxLength={128}
              placeholder={
                confirm
                  ? "12자 이상, 영문 대·소문자와 숫자"
                  : "비밀번호를 입력해 주세요"
              }
              disabled={pending}
              aria-describedby={confirm ? "password-help" : undefined}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={visible ? "비밀번호 숨기기" : "비밀번호 표시"}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? (
                <EyeOff size={19} aria-hidden="true" />
              ) : (
                <Eye size={19} aria-hidden="true" />
              )}
            </button>
          </div>
          {confirm && (
            <p className="field-help" id="password-help">
              12자 이상이며 영문 대문자·소문자·숫자를 포함해야 합니다.
            </p>
          )}
        </div>
      )}
      {confirm && (
        <div className="field">
          <label htmlFor="confirmation">비밀번호 확인</label>
          <input
            id="confirmation"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={pending}
            placeholder="한 번 더 입력해 주세요"
          />
        </div>
      )}
      <button
        className="button button-primary button-full"
        type="submit"
        disabled={pending || !available}
      >
        {pending ? (
          <>
            <LoaderCircle className="spin" size={18} aria-hidden="true" />
            처리 중
          </>
        ) : (
          <>
            {buttons[mode]}
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
      {mode === "signup" && (
        <p className="fine-print">
          가입 후 이메일 인증을 완료하면 이용할 수 있습니다.
          <br />
          개인 문서와 지원 이력은 이 단계에서 수집하지 않습니다.
        </p>
      )}
    </form>
  );
}
