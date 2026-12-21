"use client";

import type { CSSProperties } from "react";
import BrandingPanel from "@/components/auth/branding-panel";
import { LoginForm } from "@/components/auth/login-form";
import { CornerStripesBottom } from "@/components/auth/stripes";
import { useSpotlight } from "@/components/auth/use-spotlight";

export default function LoginPage() {
  const ref = useSpotlight<HTMLElement>();

  return (
    <main
      ref={ref}
      style={
        { "--x": "62%", "--y": "80%", "--px": 0, "--py": 0 } as CSSProperties
      }
      className="group relative grid min-h-screen grid-cols-1 bg-night lg:h-screen lg:grid-cols-2 lg:overflow-hidden"
    >
      {/* One gym photo behind the whole page (desktop), so the card floats over it */}
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden overflow-hidden lg:block"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/gym-background-wide.jpg"
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover transition-transform duration-500 ease-out"
          style={{
            objectPosition: "0% 100%",
            transform:
              "translate3d(calc(var(--px) * -0.35rem), calc(var(--py) * -0.25rem), 0) scale(1.015)",
            transformOrigin: "0% 100%",
          }}
        />
        {/* flashlight: dims everything except around the cursor */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle 17rem at var(--x) var(--y), rgba(0,0,0,0) 0%, rgba(0,0,0,.5) 100%)",
          }}
        />
        {/* warm orange bloom under the cursor */}
        <div
          className="absolute inset-0 opacity-50 transition-opacity duration-500 group-data-[active]:opacity-100"
          style={{
            background:
              "radial-gradient(circle 11rem at var(--x) var(--y), rgba(255,121,0,.24), rgba(255,121,0,0) 70%)",
            mixBlendMode: "screen",
          }}
        />
      </div>

      <BrandingPanel />

      <CornerStripesBottom className="pointer-events-none absolute bottom-0 left-[calc(50%-7.5rem)] z-[5] hidden h-[12.5rem] w-[12.5rem] animate-stripe-br lg:block" />
      <svg
        viewBox="0 0 60 28"
        className="pointer-events-none absolute left-[75%] top-0 z-[5] hidden h-[1.75rem] w-[3.75rem] lg:block"
        aria-hidden="true"
      >
        <polygon points="34,0 60,0 26,28 0,28" fill="#FF7900" opacity=".85" />
      </svg>

      <section className="relative z-10 flex items-center justify-center bg-night px-4 pb-8 pt-2 sm:px-8 lg:flex lg:bg-transparent lg:px-8 lg:py-7">
        <LoginForm />
      </section>
    </main>
  );
}
