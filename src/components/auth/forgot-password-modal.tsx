"use client";

import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { forgotPasswordAction } from "@/lib/auth/actions";

export default function ForgotPasswordModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Enter your registered email address.");
      return;
    }
    setError("");
    setLoading(true);
    const res = await forgotPasswordAction(email.trim());
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    toast.success("Password reset link sent if account exists.");
    setSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fp-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-neutral-500 hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>
        <h3 id="fp-title" className="text-xl font-bold text-ink">
          Reset your password
        </h3>
        <p className="mt-1 text-sm text-neutral-500">
          Enter the registered email address for your account. Trainers without
          an email should contact the Gym Owner.
        </p>
        {sent ? (
          <p className="mt-5 rounded-xl bg-mist p-4 text-sm text-ink">
            If an account exists for <strong>{email}</strong>, a password reset
            link has been sent.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3" noValidate>
            <input
              autoFocus
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@mcfittrichy.in"
              className="h-12 w-full rounded-xl border border-line bg-mist/60 px-4 text-sm outline-none focus:border-brand"
            />
            {error ? (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={loading}
              className="h-12 w-full rounded-xl bg-brand font-semibold text-white transition hover:bg-brand-dark disabled:opacity-70"
            >
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
