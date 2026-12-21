import { ShieldCheck } from "lucide-react";

export default function SecurityFooter() {
  return (
    <div className="mt-6 lg:mt-8">
      <div className="flex items-center gap-5 text-sm text-ink/70">
        <span className="h-px flex-1 bg-line" />
        <span>Secure &amp; Trusted Access</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="mt-4 flex items-center justify-center gap-3 lg:mt-5">
        <ShieldCheck className="h-9 w-9 fill-ink text-white" strokeWidth={1.6} />
        <div className="leading-tight">
          <p className="text-[1.05rem] font-extrabold text-ink">
            MC FIT TRICHY
          </p>
          <p className="text-xs text-ink/80">Gym Management System</p>
        </div>
      </div>
    </div>
  );
}
