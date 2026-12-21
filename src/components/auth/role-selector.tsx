"use client";

import { User } from "lucide-react";
import { DumbbellIcon } from "@/components/auth/logo";

export type Role = "owner" | "trainer";

export default function RoleSelector({
  value,
  onChange,
}: {
  value: Role;
  onChange: (r: Role) => void;
}) {
  const items = [
    {
      id: "owner" as Role,
      label: "Owner / Admin",
      icon: (
        <User className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.7} />
      ),
    },
    {
      id: "trainer" as Role,
      label: "Trainer",
      icon: <DumbbellIcon className="h-5 w-6 sm:h-6 sm:w-7" />,
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Sign in as"
      className="relative grid grid-cols-2 rounded-[1rem] bg-[#F1F1F2]"
    >
      {/* sliding orange pill */}
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1/2 rounded-[1rem] bg-brand shadow-md shadow-brand/30 transition-transform duration-300 ease-[cubic-bezier(.34,1.4,.5,1)] ${
          value === "trainer" ? "translate-x-full" : ""
        }`}
      />
      {items.map(({ id, label, icon }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(id)}
            className={`relative z-10 flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-[1rem] px-2 text-xs font-bold transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:h-[3.5rem] sm:gap-2.5 sm:text-base ${
              active ? "text-white" : "text-ink hover:text-brand"
            }`}
          >
            {icon}
            {label}
          </button>
        );
      })}
    </div>
  );
}
