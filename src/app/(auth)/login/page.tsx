"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Dumbbell,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Users,
  CreditCard,
  BarChart3,
} from "lucide-react";
import { Manrope, Inter } from "next/font/google";
import { toast } from "sonner";
import { loginAction } from "@/lib/auth/actions";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export default function LoginPage() {
  const [role, setRole] = useState<"owner" | "trainer">("owner");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (role === "trainer" && !identifier.trim()) {
      toast.error("Please enter your Trainer Name.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginAction({
        identifier: role === "trainer" ? identifier.trim() : undefined,
        password,
        selectedTab: role,
      });

      if (result?.error) {
        toast.error(result.error);
      }
    } catch {
      // Next.js redirect() throws NEXT_REDIRECT on success
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main
      className={`${manrope.variable} ${inter.variable} min-h-screen bg-white font-[var(--font-inter)]`}
    >
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* LEFT PANEL */}
        <section className="relative hidden overflow-hidden bg-[#111111] lg:flex lg:flex-col lg:justify-between">
          {/* Background Image */}
          <div
            className="absolute inset-0 bg-cover bg-center opacity-35"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=85')",
            }}
          />

          {/* Dark Overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-black/95 via-black/75 to-black/90" />

          {/* Orange Decorative Shapes */}
          <div className="absolute -right-20 top-0 h-full w-40 -skew-x-12 bg-[#FF6B00]/10" />
          <div className="absolute right-20 top-0 h-full w-[2px] -skew-x-12 bg-[#FF6B00]/50" />

          {/* Logo */}
          <div className="relative z-10 flex items-center gap-3 px-12 py-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#FF6B00]">
              <Dumbbell size={31} className="text-white" strokeWidth={2.5} />
            </div>

            <div>
              <h1 className="font-[var(--font-manrope)] text-2xl font-extrabold tracking-wide text-white">
                MC FIT
              </h1>

              <p className="text-xs font-bold tracking-[5px] text-[#FF6B00]">
                TRICHY
              </p>

              <p className="mt-1 text-[10px] tracking-[2px] text-gray-400">
                GYM &amp; FITNESS STUDIO
              </p>
            </div>
          </div>

          {/* Main Content */}
          <div className="relative z-10 max-w-xl px-12 pb-16">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#FF6B00]/30 bg-[#FF6B00]/10 px-4 py-2 text-xs font-semibold text-[#FF8A38]">
              <span className="h-2 w-2 rounded-full bg-[#FF6B00]" />
              GYM MANAGEMENT SYSTEM
            </div>

            <h2 className="font-[var(--font-manrope)] text-5xl font-extrabold leading-tight text-white">
              Stronger Today,
              <br />
              <span className="text-[#FF6B00]">Healthier Tomorrow.</span>
            </h2>

            <p className="mt-6 max-w-md text-base leading-8 text-gray-300">
              Manage your gym smarter. Track members, simplify billing and keep
              your fitness business organized in one place.
            </p>

            {/* Features */}
            <div className="mt-10 space-y-5">
              <Feature
                icon={<Users size={20} />}
                title="Track Members"
                description="Manage registrations and memberships easily."
              />

              <Feature
                icon={<CreditCard size={20} />}
                title="Manage Payments"
                description="Handle payments, installments and receipts."
              />

              <Feature
                icon={<BarChart3 size={20} />}
                title="Get Reports"
                description="Understand your gym's performance."
              />
            </div>
          </div>

          {/* Bottom Text */}
          <div className="relative z-10 flex items-center justify-between border-t border-white/10 px-12 py-6">
            <p className="text-xs text-gray-400">
              © 2026 MC FIT TRICHY. All rights reserved.
            </p>

            <p className="text-xs font-semibold tracking-wider text-[#FF6B00]">
              TRAIN HARD. STAY FIT.
            </p>
          </div>
        </section>

        {/* RIGHT PANEL */}
        <section className="flex items-center justify-center bg-[#F8F8F8] px-5 py-10 sm:px-10">
          <div className="w-full max-w-[460px]">
            {/* Mobile Logo */}
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF6B00]">
                <Dumbbell className="text-white" size={27} />
              </div>

              <div>
                <h1 className="font-[var(--font-manrope)] text-xl font-extrabold text-[#111111]">
                  MC FIT
                </h1>
                <p className="text-[10px] font-bold tracking-[4px] text-[#FF6B00]">
                  TRICHY
                </p>
              </div>
            </div>

            {/* Login Card */}
            <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-[0_15px_60px_rgba(0,0,0,0.06)] sm:p-10">
              <div className="mb-8">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50">
                  <Lock size={23} className="text-[#FF6B00]" />
                </div>

                <h2 className="font-[var(--font-manrope)] text-3xl font-extrabold text-[#111111]">
                  Welcome Back!
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  Sign in to access your gym management dashboard.
                </p>
              </div>

              {/* Role Selection */}
              <div className="mb-7 grid grid-cols-2 rounded-xl bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setRole("owner")}
                  className={`rounded-lg py-3 text-sm font-semibold transition ${
                    role === "owner"
                      ? "bg-[#111111] text-white shadow"
                      : "text-gray-500 hover:text-black"
                  }`}
                >
                  Owner / Admin
                </button>

                <button
                  type="button"
                  onClick={() => setRole("trainer")}
                  className={`rounded-lg py-3 text-sm font-semibold transition ${
                    role === "trainer"
                      ? "bg-[#111111] text-white shadow"
                      : "text-gray-500 hover:text-black"
                  }`}
                >
                  Trainer
                </button>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Trainer Name (shown only for Trainer tab) */}
                {role === "trainer" ? (
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Trainer Name
                    </label>

                    <div className="flex items-center rounded-xl border border-gray-200 bg-[#F9F9F9] px-4 transition focus-within:border-[#FF6B00] focus-within:ring-2 focus-within:ring-orange-100">
                      <Mail size={19} className="text-gray-400" />

                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        autoComplete="username"
                        placeholder="Enter your name"
                        className="w-full bg-transparent px-3 py-4 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                      />
                    </div>
                  </div>
                ) : null}

                {/* Password */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Password
                  </label>

                  <div className="flex items-center rounded-xl border border-gray-200 bg-[#F9F9F9] px-4 transition focus-within:border-[#FF6B00] focus-within:ring-2 focus-within:ring-orange-100">
                    <Lock size={19} className="text-gray-400" />

                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="w-full bg-transparent px-3 py-4 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="text-gray-400 hover:text-gray-700"
                    >
                      {showPassword ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Remember & Forgot Password */}
                <div className="flex items-center justify-between text-sm">
                  <label className="flex cursor-pointer items-center gap-2 text-gray-600">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 accent-[#FF6B00]"
                    />
                    Remember me
                  </label>

                  <Link
                    href="/forgot-password"
                    className="font-semibold text-[#FF6B00] hover:text-[#E65F00]"
                  >
                    Forgot password?
                  </Link>
                </div>

                {/* Login Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#FF6B00] py-4 font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-[#E65F00] active:scale-[0.98] disabled:opacity-60"
                >
                  {isSubmitting ? "Signing in..." : "Login to Dashboard"}
                  <ArrowRight size={19} />
                </button>
              </form>

              {/* Security Information */}
              <div className="mt-8 flex items-center justify-center gap-2 border-t border-gray-100 pt-6 text-xs text-gray-400">
                <ShieldCheck size={16} className="text-green-600" />
                Secure &amp; Trusted Access
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-gray-400">
              MC FIT TRICHY · Gym Management System
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

// Reusable Feature Component
function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FF6B00]/30 bg-[#FF6B00]/10 text-[#FF6B00]">
        {icon}
      </div>

      <div>
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <p className="mt-1 text-xs text-gray-400">{description}</p>
      </div>
    </div>
  );
}
