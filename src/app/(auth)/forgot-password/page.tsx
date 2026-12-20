"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { forgotPasswordAction } from "@/lib/auth/actions";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await forgotPasswordAction(email);
    setLoading(false);

    if (res.error) {
      toast.error(res.error);
    } else if (res.success) {
      toast.success(res.success);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111111] px-4">
      <Card className="w-full max-w-md border-neutral-800 bg-white">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-[#111111]">
            Reset Password
          </CardTitle>
          <CardDescription>
            Enter your registered email address to receive a password reset link.
            Trainers without an email should contact the Gym Owner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@mcfittrichy.in"
                className="pl-10"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#FF6B00] text-white hover:bg-[#e05e00]"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-[#FF6B00]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
