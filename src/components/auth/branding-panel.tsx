import type { CSSProperties } from "react";
import { Bell, BarChart3, CreditCard, BicepsFlexed } from "lucide-react";
import Logo from "@/components/auth/logo";
import { CornerStripesTopLeft } from "@/components/auth/stripes";

const features = [
  { icon: BicepsFlexed, label: "Track Members" },
  { icon: CreditCard, label: "Manage Payments" },
  { icon: BarChart3, label: "Get Reports" },
  { icon: Bell, label: "Send Reminders" },
];

export default function BrandingPanel() {
  return (
    <section
      style={
        { "--x": "62%", "--y": "80%", "--px": 0, "--py": 0 } as CSSProperties
      }
      className="relative z-[1] overflow-hidden bg-night px-5 pb-7 pt-8 sm:px-12 sm:pb-10 sm:pt-10 lg:flex lg:h-full lg:flex-col lg:justify-center lg:bg-transparent lg:px-16 lg:py-12"
    >
      {/* mobile gym background */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/gym-background.jpg"
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full select-none object-cover lg:hidden"
        style={{
          objectPosition: "30% 100%",
          transform:
            "translate3d(calc(var(--px) * -0.35rem), calc(var(--py) * -0.25rem), 0) scale(1.015)",
          transformOrigin: "0% 100%",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:hidden"
        style={{
          background:
            "radial-gradient(circle 17rem at var(--x) var(--y), rgba(0,0,0,0) 0%, rgba(0,0,0,.55) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50 lg:hidden"
        style={{
          background:
            "radial-gradient(circle 11rem at var(--x) var(--y), rgba(255,121,0,.24), rgba(255,121,0,0) 70%)",
          mixBlendMode: "screen",
        }}
      />
      {/* Seamless bottom fade into night (#080808) so there is no hard image seam on mobile */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-night via-night/80 to-transparent lg:hidden"
      />

      <CornerStripesTopLeft className="pointer-events-none absolute left-0 top-0 w-20 animate-stripe-tl lg:w-[8.2rem]" />

      <div className="relative mx-auto w-full max-w-[24rem] lg:mx-0">
        <div className="animate-rise">
          <Logo />
        </div>

        <h1 className="mt-6 text-[1.9rem] font-extrabold italic leading-[1.1] text-white sm:mt-8 sm:text-5xl lg:mt-12 lg:text-[2.85rem]">
          <span className="block animate-wipe" style={{ animationDelay: ".25s" }}>
            Stronger Today,
          </span>
          <span
            className="block animate-wipe text-brand"
            style={{ animationDelay: ".5s" }}
          >
            Healthier Tomorrow
          </span>
        </h1>

        <p
          className="mt-4 animate-rise text-base text-white/85 lg:text-lg"
          style={{ animationDelay: ".75s" }}
        >
          Train Hard. Stay Fit. Live Better.
        </p>

        <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-3 lg:block lg:space-y-2.5">
          {features.map(({ icon: Icon, label }, i) => (
            <li
              key={label}
              className="group/f flex animate-slide-in cursor-default items-center gap-2 text-xs text-white/90 transition-transform duration-300 hover:translate-x-1.5 sm:gap-2.5 sm:whitespace-nowrap sm:text-sm lg:gap-4 lg:text-base"
              style={{ animationDelay: `${0.9 + i * 0.1}s` }}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 ring-1 ring-white/10 transition-all duration-300 group-hover/f:bg-brand group-hover/f:shadow-[0_0_18px_rgba(255,121,0,.6)] group-hover/f:ring-brand">
                <Icon className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.5} />
              </span>
              <span className="transition-colors group-hover/f:text-white">
                {label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
