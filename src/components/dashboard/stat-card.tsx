import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  href?: string;
  tone?: "default" | "orange" | "success" | "warning" | "danger";
}

const TONE_STYLES = {
  default: "border border-[#262B3D] bg-[#161923] text-[#E0E7FF]",
  orange: "border border-[#F97316]/30 bg-[#F97316]/15 text-[#F97316]",
  success: "border border-[#10B981]/30 bg-[#10B981]/15 text-[#10B981]",
  warning: "border border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#F59E0B]",
  danger: "border border-[#E11D48]/30 bg-[#E11D48]/15 text-[#E11D48]",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  href,
  tone = "default",
}: StatCardProps) {
  const content = (
    <Card
      className={cn(
        "border-[#262B3D] bg-[#11131C]/95 transition-all",
        href && "hover:-translate-y-0.5 hover:border-[#F97316]/50"
      )}
    >
      <CardContent className="flex items-start justify-between p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            {title}
          </p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-[#F8FAFC]">
            {value}
          </p>
          {subtitle ? (
            <p className="mt-1 truncate text-xs text-[#94A3B8]">{subtitle}</p>
          ) : null}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            TONE_STYLES[tone]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {content}
      </Link>
    );
  }

  return content;
}
