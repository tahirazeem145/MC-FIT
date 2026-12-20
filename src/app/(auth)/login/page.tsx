import {
  BarChart3,
  Bell,
  CreditCard,
  Dumbbell,
  Users,
} from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

const FEATURES = [
  { icon: Users, label: "Track Members" },
  { icon: CreditCard, label: "Manage Payments" },
  { icon: BarChart3, label: "Get Reports" },
  { icon: Bell, label: "Send Reminders" },
];

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#111111] lg:flex-row">
      {/* Subtle diagonal orange accent bars */}
      <div className="pointer-events-none absolute -left-10 top-0 hidden h-36 w-5 -skew-x-12 bg-[#FF6B00] lg:block" />
      <div className="pointer-events-none absolute bottom-0 left-[44%] hidden h-28 w-10 -skew-x-12 bg-[#FF6B00]/90 lg:block" />

      {/* Left Brand & Feature Panel */}
      <div className="relative flex flex-1 flex-col justify-center px-8 py-12 text-white sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-md lg:mx-0">
          {/* Logo */}
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-2.5 text-[#FF6B00]">
              <Dumbbell className="h-9 w-9 stroke-[2.2]" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              <span className="text-white">MC FIT </span>
              <span className="text-[#FF6B00]">TRICHY</span>
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs font-medium tracking-[0.25em] text-neutral-400">
              <span>GYM &amp; FITNESS STUDIO</span>
            </div>
          </div>

          {/* Tagline */}
          <h2 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Stronger Today,
            <br />
            <span className="text-[#FF6B00]">Healthier Tomorrow</span>
          </h2>
          <p className="mt-3 text-sm text-neutral-300">
            Train Hard. Stay Fit. Live Better.
          </p>

          {/* Feature Highlights */}
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-700 bg-[#1C1C1C] text-neutral-200">
                  <Icon className="h-4 w-4 text-[#FF6B00]" />
                </span>
                <span className="text-sm font-medium text-neutral-200">
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right Login Card Panel */}
      <div className="flex flex-1 items-center justify-center bg-[#181818]/60 px-4 py-10 sm:px-8 lg:bg-transparent lg:py-12">
        <LoginForm />
      </div>
    </div>
  );
}
