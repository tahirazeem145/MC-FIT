"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  memberFormSchema,
  type MemberFormValues,
} from "@/lib/members/schemas";
import {
  createMemberAction,
  updateMemberAction,
} from "@/lib/members/actions";
import { getTodayIST } from "@/lib/utils/format";
import type { Member } from "@/types/database";

interface MemberFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member?: Member | null;
  redirectToProfileOnCreate?: boolean;
}

export function MemberFormDialog({
  open,
  onOpenChange,
  member,
  redirectToProfileOnCreate = true,
}: MemberFormDialogProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const isEditing = Boolean(member);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      full_name: member?.full_name ?? "",
      phone: member?.phone ?? "",
      email: member?.email ?? "",
      gender: (member?.gender as "male" | "female" | "other") ?? "none",
      joining_date: member?.joining_date ?? getTodayIST(),
      notes: member?.notes ?? "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        full_name: member?.full_name ?? "",
        phone: member?.phone ?? "",
        email: member?.email ?? "",
        gender: (member?.gender as "male" | "female" | "other") ?? "none",
        joining_date: member?.joining_date ?? getTodayIST(),
        notes: member?.notes ?? "",
      });
    }
  }, [open, member, reset]);

  async function onSubmit(values: MemberFormValues) {
    setSubmitting(true);
    const res = isEditing && member
      ? await updateMemberAction(member.id, values)
      : await createMemberAction(values);

    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      isEditing
        ? "Member details updated successfully."
        : "Member registered successfully!"
    );
    onOpenChange(false);

    if (!isEditing && redirectToProfileOnCreate && res.memberId) {
      router.push(`/members/${res.memberId}`);
    } else {
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Member Details" : "Add New Member"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update member contact information and notes."
              : "Register a new gym member. You can assign a membership plan right after saving."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="full_name">
              Full Name <span className="text-red-600">*</span>
            </Label>
            <Input
              id="full_name"
              placeholder="e.g., Arjun Kumar"
              {...register("full_name")}
            />
            {errors.full_name ? (
              <p className="text-xs text-red-600">{errors.full_name.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="phone">
                Phone Number <span className="text-red-600">*</span>
              </Label>
              <Input
                id="phone"
                placeholder="9876543210"
                maxLength={10}
                inputMode="numeric"
                {...register("phone")}
              />
              {errors.phone ? (
                <p className="text-xs text-red-600">{errors.phone.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="joining_date">Joining Date</Label>
              <Input
                id="joining_date"
                type="date"
                {...register("joining_date")}
              />
              {errors.joining_date ? (
                <p className="text-xs text-red-600">
                  {errors.joining_date.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email (Optional)</Label>
              <Input
                id="email"
                type="email"
                placeholder="member@example.com"
                {...register("email")}
              />
              {errors.email ? (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Gender (Optional)</Label>
              <Controller
                name="gender"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ?? "none"}
                    onValueChange={(v) =>
                      field.onChange(
                        (v ?? "none") as MemberFormValues["gender"]
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Prefer not to say</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Fitness goals, health notes, preferred batch..."
              {...register("notes")}
            />
            {errors.notes ? (
              <p className="text-xs text-red-600">{errors.notes.message}</p>
            ) : null}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#F97316] text-white hover:bg-[#EA580C]"
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Register Member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
