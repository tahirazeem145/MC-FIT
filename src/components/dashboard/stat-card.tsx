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
  default: "bg-neutral-100 text-[#111111]",
  orange: "bg-[#FFF3EB] text-[#FF6B00]",
  success: "bg-emerald-50 text-[#16A34A]",
  warning: "bg-amber-50 text-[#F59E0B]",
  danger: "bg-red-50 text-[#DC2626]",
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
        "border-[#E5E5E5] bg-white shadow-xs transition-all",
        href && "hover:-translate-y-0.5 hover:border-[#FF6B00]/50 hover:shadow-md"
      )}
    >
      <CardContent className="flex items-start justify-between p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-[#111111]">
            {value}
          </p>
          {subtitle ? (
            <p className="mt-1 truncate text-xs text-neutral-500">{subtitle}</p>
          ) : null}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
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
