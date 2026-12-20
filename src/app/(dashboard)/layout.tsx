import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/get-current-user";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return <AppShell staff={staff}>{children}</AppShell>;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] text-sm text-neutral-500">
          Loading MC FIT TRICHY...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
