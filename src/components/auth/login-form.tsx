"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dumbbell,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { loginAction } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  identifier: z.string().trim().min(2, "Please enter your login ID"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function LoginForm() {
  const [selectedTab, setSelectedTab] = useState<"owner" | "trainer">("owner");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      identifier: "",
      password: "",
      rememberMe: true,
    },
  });

  const rememberMe = watch("rememberMe");

  async function onSubmit(values: FormValues) {
    setIsSubmitting(true);
    try {
      const result = await loginAction({
        identifier: values.identifier,
        password: values.password,
        selectedTab,
      });

      if (result?.error) {
        toast.error(result.error);
      }
    } catch {
      // Next.js redirect() throws a NEXT_REDIRECT error on success; ignore it here.
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative w-full max-w-[440px] overflow-hidden rounded-2xl bg-white p-8 shadow-2xl sm:p-10">
      {/* Subtle top-right brand corner accent */}
      <div className="pointer-events-none absolute -right-4 top-0 flex gap-2">
        <div className="h-12 w-3 -skew-x-12 bg-neutral-200" />
        <div className="h-12 w-4 -skew-x-12 bg-[#FF6B00]" />
      </div>

      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
          Welcome Back!
        </h1>
        <p className="mt-1.5 text-sm text-neutral-500">
          Login to access MC FIT TRICHY management system
        </p>
      </div>

      {/* Cosmetic Role Tab Switcher (Permissions are always verified in DB) */}
      <div className="mt-7 grid grid-cols-2 rounded-xl bg-neutral-100 p-1">
        <button
          type="button"
          onClick={() => setSelectedTab("owner")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all",
            selectedTab === "owner"
              ? "bg-[#FF6B00] text-white shadow-sm"
              : "text-neutral-600 hover:text-neutral-900"
          )}
        >
          <User className="h-4 w-4" />
          Owner / Admin
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab("trainer")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all",
            selectedTab === "trainer"
              ? "bg-[#FF6B00] text-white shadow-sm"
              : "text-neutral-600 hover:text-neutral-900"
          )}
        >
          <Dumbbell className="h-4 w-4" />
          Trainer
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <div>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              {...register("identifier")}
              type="text"
              autoComplete="username"
              placeholder={
                selectedTab === "owner"
                  ? "Email or Phone Number"
                  : "Trainer Name, Email or Phone"
              }
              className="h-11 border-neutral-200 bg-neutral-50/50 pl-10 text-sm focus-visible:border-[#FF6B00] focus-visible:ring-[#FF6B00]/20"
            />
          </div>
          {errors.identifier ? (
            <p className="mt-1 text-xs text-red-600">
              {errors.identifier.message}
            </p>
          ) : null}
        </div>

        <div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              {...register("password")}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter Password"
              className="h-11 border-neutral-200 bg-neutral-50/50 pl-10 pr-10 text-sm focus-visible:border-[#FF6B00] focus-visible:ring-[#FF6B00]/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p className="mt-1 text-xs text-red-600">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-600">
            <Checkbox
              checked={Boolean(rememberMe)}
              onCheckedChange={(checked) =>
                setValue("rememberMe", checked === true)
              }
              className="border-neutral-300 data-[state=checked]:border-[#FF6B00] data-[state=checked]:bg-[#FF6B00]"
            />
            Remember Me
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-[#FF6B00] hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 h-11 w-full bg-[#FF6B00] text-sm font-semibold text-white hover:bg-[#e05e00]"
        >
          <LogIn className="mr-2 h-4 w-4" />
          {isSubmitting ? "Signing in..." : "Login"}
        </Button>
      </form>

      <div className="mt-7 border-t border-neutral-100 pt-5 text-center">
        <p className="text-xs text-neutral-400">Secure &amp; Trusted Access</p>
        <div className="mt-2 flex items-center justify-center gap-2 text-left">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#111111] text-white">
            <ShieldCheck className="h-4 w-4 text-[#FF6B00]" />
          </div>
          <div>
            <p className="text-xs font-bold leading-tight text-[#111111]">
              MC FIT TRICHY
            </p>
            <p className="text-[10px] leading-tight text-neutral-500">
              Gym Management System
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
