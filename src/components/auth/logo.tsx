export function DumbbellIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 112 64"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="1" y="17" width="10" height="30" rx="5" />
      <rect x="14" y="5" width="13" height="54" rx="6.5" />
      <rect x="85" y="5" width="13" height="54" rx="6.5" />
      <rect x="101" y="17" width="10" height="30" rx="5" />
      <rect x="29" y="22" width="9" height="20" rx="2" />
      <rect x="74" y="22" width="9" height="20" rx="2" />
      <rect x="38" y="28" width="36" height="8" />
    </svg>
  );
}

export default function Logo() {
  return (
    <div className="flex flex-col items-center text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/mcfit-logo.jpg"
        alt="MC FIT TRICHY"
        className="h-20 w-auto rounded-xl object-contain shadow-lg transition-transform duration-300 hover:-translate-y-1 hover:scale-105 lg:h-24"
      />
      <p className="mt-3 text-[2rem] font-extrabold leading-none tracking-wide text-white lg:mt-[0.9rem] lg:text-[2.25rem]">
        MC FIT <span className="text-brand">TRICHY</span>
      </p>
      <div className="mt-2 flex w-full items-center gap-3 text-[0.65rem] tracking-[0.25em] text-white/85 lg:mt-[0.8rem] lg:text-[0.8rem]">
        <span className="h-px flex-1 bg-white/35" />
        <span className="whitespace-nowrap">GYM &amp; FITNESS STUDIO</span>
        <span className="h-px flex-1 bg-white/35" />
      </div>
    </div>
  );
}
