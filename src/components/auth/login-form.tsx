"use client";

import { FormEvent, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Eye, EyeOff, Loader2, Lock, LogIn, Mail } from "lucide-react";
import { toast } from "sonner";
import RoleSelector, { type Role } from "@/components/auth/role-selector";
import SecurityFooter from "@/components/auth/security-footer";
import ForgotPasswordModal from "@/components/auth/forgot-password-modal";
import { useSpotlight } from "@/components/auth/use-spotlight";
import { loginAction } from "@/lib/auth/actions";

const field =
  "group flex h-[3.4rem] items-center gap-4 rounded-[1rem] border bg-white px-4 transition-all duration-200 hover:border-brand/60 hover:shadow-md focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20";

export function LoginForm() {
  const [role, setRole] = useState<Role>("owner");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const wrap = useSpotlight<HTMLDivElement>(true);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (role === "trainer" && !identifier.trim()) {
      next.identifier = "Enter your Trainer Name.";
    }
    if (!password || password.length < 6) {
      next.password = "Enter your password (at least 6 characters).";
    }
    setErrors(next);
    if (Object.keys(next).length) {
      setAttempt((a) => a + 1);
      return;
    }

    setLoading(true);
    try {
      const result = await loginAction({
        identifier: role === "trainer" ? identifier.trim() : undefined,
        password,
        selectedTab: role,
      });

      if (result?.error) {
        toast.error(result.error);
        setAttempt((a) => a + 1);
      }
    } catch {
      // Next.js redirect() throws NEXT_REDIRECT on success
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      ref={wrap}
      className="group relative mx-auto w-full max-w-[34rem] animate-rise rounded-[1.4rem] p-[2px] shadow-2xl lg:flex lg:h-full lg:max-w-none lg:flex-col"
      style={{ animationDelay: ".15s" }}
    >
      {/* cursor-following glow on the card edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[1.4rem] opacity-0 transition-opacity duration-300 group-data-[active]:opacity-100"
        style={{
          background:
            "radial-gradient(18rem circle at var(--x, 50%) var(--y, 0%), #FF7900 0%, rgba(255,121,0,0) 65%)",
        }}
      />
      <div className="relative isolate mx-auto flex w-full flex-1 flex-col justify-center overflow-hidden rounded-[1.35rem] bg-[#FAFAFB] px-5 py-6 sm:px-10 sm:py-8 lg:px-12 lg:py-10">
        {/* soft light inside the card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-data-[active]:opacity-100"
          style={{
            background:
              "radial-gradient(24rem circle at var(--x, 50%) var(--y, 0%), rgba(255,121,0,.10), rgba(255,121,0,0) 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute right-[2.6rem] top-[1.1rem] hidden -skew-x-[28deg] gap-1.5 sm:flex"
          aria-hidden="true"
        >
          <span className="h-[2rem] w-[0.9rem] bg-line" />
          <span className="h-[2rem] w-[0.9rem] bg-brand" />
        </div>

        <h2 className="text-center text-3xl font-extrabold text-ink sm:text-4xl">
          Welcome Back!
        </h2>
        <p className="mt-2 text-center text-sm text-ink/85 sm:text-base">
          Login to access MC FIT TRICHY management system
        </p>

        <form onSubmit={submit} noValidate className="mt-7 space-y-4">
          <div className="mb-2">
            <RoleSelector value={role} onChange={setRole} />
          </div>

          {/* Trainer Name (shown only for Trainer role) */}
          {role === "trainer" ? (
            <div
              key={`i${attempt}`}
              className={errors.identifier ? "animate-shake" : ""}
            >
              <label
                className={`${field} ${errors.identifier ? "border-red-500" : "border-line"}`}
              >
                <Mail
                  className="h-5 w-5 shrink-0 text-ink transition-colors group-focus-within:text-brand"
                  strokeWidth={1.7}
                />
                <input
                  type="text"
                  autoComplete="username"
                  aria-label="Trainer Name"
                  placeholder="Enter your name"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="h-full w-full bg-transparent text-base text-ink outline-none placeholder:text-neutral-400"
                />
              </label>
              {errors.identifier ? (
                <p role="alert" className="mt-1.5 pl-2 text-sm text-red-600">
                  {errors.identifier}
                </p>
              ) : null}
            </div>
          ) : null}

          <div
            key={`p${attempt}`}
            className={errors.password ? "animate-shake" : ""}
          >
            <label
              className={`${field} ${errors.password ? "border-red-500" : "border-line"}`}
            >
              <Lock
                className="h-5 w-5 shrink-0 text-ink transition-colors group-focus-within:text-brand"
                strokeWidth={1.7}
              />
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                aria-label="Password"
                placeholder="Enter Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-full w-full bg-transparent text-base text-ink outline-none placeholder:text-neutral-400"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {show ? (
                  <Eye className="h-5 w-5" />
                ) : (
                  <EyeOff className="h-5 w-5" />
                )}
              </button>
            </label>
            {errors.password ? (
              <p role="alert" className="mt-1.5 pl-2 text-sm text-red-600">
                {errors.password}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="flex cursor-pointer select-none items-center gap-3 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="peer sr-only"
              />
              <span className="grid h-5 w-5 place-items-center rounded-md border-2 border-line bg-white text-transparent transition peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
              Remember Me
            </label>
            <button
              type="button"
              onClick={() => setForgot(true)}
              className="text-sm font-bold text-brand hover:underline"
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="relative flex h-[3.6rem] w-full items-center justify-center gap-3 overflow-hidden rounded-[1rem] bg-brand text-base font-bold text-white shadow-lg shadow-brand/30 transition duration-200 before:absolute before:inset-y-0 before:-left-1/3 before:w-1/4 before:-skew-x-[20deg] before:bg-white/35 before:transition-transform before:duration-700 hover:-translate-y-0.5 hover:bg-brand-dark hover:before:translate-x-[650%] active:scale-[.985] disabled:cursor-wait disabled:opacity-80 disabled:hover:translate-y-0 sm:text-lg"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <LogIn className="h-5 w-5" />
            )}
            {loading ? "Logging in…" : "Login to Dashboard"}
          </button>
        </form>

        <SecurityFooter />
        {forgot && typeof document !== "undefined"
          ? createPortal(
              <ForgotPasswordModal onClose={() => setForgot(false)} />,
              document.body
            )
          : null}
      </div>
    </div>
  );
}
