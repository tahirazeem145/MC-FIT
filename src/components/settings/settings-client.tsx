"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format, parseISO } from "date-fns";
import {
  Building2,
  CalendarOff,
  KeyRound,
  MessageCircle,
  Plus,
  Power,
  QrCode,
  Save,
  Send,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  changeOwnerPasswordAction,
  createTrainerAction,
  sendHolidayAnnouncementAction,
  toggleTrainerActiveAction,
  updateGymSettingsAction,
  uploadGymAssetAction,
} from "@/lib/settings/actions";
import { formatDisplayDate, getTodayIST } from "@/lib/utils/format";
import type { Profile } from "@/types/database";

export interface GymSettingsRow {
  id: number;
  gym_name: string;
  logo_url: string | null;
  address: string;
  phone: string;
  email: string;
  upi_id: string | null;
  upi_qr_url: string | null;
  expiry_warning_days: number;
  payment_grace_days: number;
  auto_reminders_enabled: boolean;
}

interface SettingsClientProps {
  settings: GymSettingsRow;
  trainers: Profile[];
  owner: Profile;
  activeWhatsAppCount: number;
}

export function SettingsClient({
  settings,
  trainers,
  owner,
  activeWhatsAppCount,
}: SettingsClientProps) {
  const router = useRouter();

  // Gym & Payment Settings state
  const [gymName, setGymName] = useState(settings.gym_name);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [upiId, setUpiId] = useState(settings.upi_id ?? "");
  const [expiryDays, setExpiryDays] = useState(
    String(settings.expiry_warning_days)
  );
  const [graceDays, setGraceDays] = useState(
    String(settings.payment_grace_days)
  );
  const [autoReminders, setAutoReminders] = useState(
    settings.auto_reminders_enabled
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);

  // Trainer Creation state
  const [trainerOpen, setTrainerOpen] = useState(false);
  const [tName, setTName] = useState("");
  const [tPhone, setTPhone] = useState("");
  const [tEmail, setTEmail] = useState("");
  const [tPassword, setTPassword] = useState("");
  const [creatingTrainer, setCreatingTrainer] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<Profile | null>(null);
  const [toggling, setToggling] = useState(false);

  // Owner Password state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Holiday Announcement state
  const [holidayDays, setHolidayDays] = useState("1");
  const [holidayStartDate, setHolidayStartDate] = useState(getTodayIST());
  const [holidayReason, setHolidayReason] = useState("");
  const [sendingHoliday, setSendingHoliday] = useState(false);

  const parsedHolidayDays = Math.max(1, Math.min(60, Number(holidayDays) || 1));
  const holidayReopenDate = holidayStartDate
    ? format(addDays(parseISO(holidayStartDate), parsedHolidayDays), "yyyy-MM-dd")
    : getTodayIST();

  async function handleSendHolidayAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setSendingHoliday(true);
    const res = await sendHolidayAnnouncementAction({
      days: parsedHolidayDays,
      start_date: holidayStartDate,
      reason: holidayReason,
    });
    setSendingHoliday(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    if (!res.configured) {
      toast.info(
        `Queued holiday announcement for ${res.queuedCount ?? 0} active WhatsApp members (configure Meta WhatsApp Cloud API credentials in Vercel to auto-send).`
      );
    } else if ((res.failedCount ?? 0) > 0) {
      toast.warning(
        `Sent to ${res.sentCount ?? 0} active members; ${res.failedCount ?? 0} failed (check Reminders history).`
      );
    } else {
      toast.success(
        `Holiday announcement sent to all ${res.sentCount ?? 0} active WhatsApp members!`
      );
    }
    router.refresh();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    const res = await updateGymSettingsAction({
      gym_name: gymName,
      address,
      phone,
      email,
      upi_id: upiId,
      expiry_warning_days: Number(expiryDays),
      payment_grace_days: Number(graceDays),
      auto_reminders_enabled: autoReminders,
    });
    setSavingSettings(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Gym settings saved successfully.");
    router.refresh();
  }

  async function handleAssetUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    assetType: "logo" | "upi_qr"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAsset(assetType);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("assetType", assetType);

    const res = await uploadGymAssetAction(formData);
    setUploadingAsset(null);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      assetType === "logo" ? "Gym logo uploaded!" : "UPI QR code uploaded!"
    );
    router.refresh();
  }

  async function handleCreateTrainer(e: React.FormEvent) {
    e.preventDefault();
    setCreatingTrainer(true);
    const res = await createTrainerAction({
      full_name: tName,
      phone: tPhone,
      email: tEmail,
      password: tPassword,
    });
    setCreatingTrainer(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`Trainer account created for ${tName}.`);
    setTrainerOpen(false);
    setTName("");
    setTPhone("");
    setTEmail("");
    setTPassword("");
    router.refresh();
  }

  async function handleConfirmToggleTrainer() {
    if (!toggleTarget) return;
    setToggling(true);
    const nextActive = !toggleTarget.is_active;
    const res = await toggleTrainerActiveAction(toggleTarget.id, nextActive);
    setToggling(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      nextActive
        ? `${toggleTarget.full_name} activated.`
        : `${toggleTarget.full_name} deactivated.`
    );
    setToggleTarget(null);
    router.refresh();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setUpdatingPassword(true);
    const res = await changeOwnerPasswordAction(newPassword);
    setUpdatingPassword(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Owner password updated successfully!");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
          Gym Settings &amp; Trainers
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Owner-only configuration for gym details, UPI QR, rules, and Trainer
          accounts
        </p>
      </div>

      <Tabs defaultValue="gym">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          <TabsTrigger value="gym">Gym &amp; UPI QR</TabsTrigger>
          <TabsTrigger value="rules">Rules &amp; Reminders</TabsTrigger>
          <TabsTrigger value="holidays">Holiday Announcement</TabsTrigger>
          <TabsTrigger value="trainers">
            Trainers ({trainers.length})
          </TabsTrigger>
          <TabsTrigger value="account">Owner Account</TabsTrigger>
        </TabsList>

        <TabsContent value="gym" className="mt-4 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <Building2 className="h-4 w-4 text-[#F97316]" />
                  Gym Information &amp; UPI ID
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gym-name">Gym Name</Label>
                      <Input
                        id="gym-name"
                        required
                        value={gymName}
                        onChange={(e) => setGymName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gym-phone">Contact Phone</Label>
                      <Input
                        id="gym-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gym-email">Email</Label>
                      <Input
                        id="gym-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gym-upi">UPI ID (for GPay/PhonePe)</Label>
                      <Input
                        id="gym-upi"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="mcfittrichy@okaxis"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gym-address">Gym Address</Label>
                    <Input
                      id="gym-address"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={savingSettings}
                    className="bg-[#F97316] text-white hover:bg-[#EA580C]"
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    {savingSettings ? "Saving..." : "Save Gym Settings"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Logo & UPI QR Upload */}
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <QrCode className="h-4 w-4 text-[#F97316]" />
                  Logo &amp; UPI QR Code
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Gym Logo (PNG/JPG, max 2MB)</Label>
                  {settings.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={settings.logo_url}
                      alt="Gym Logo"
                      className="h-16 w-16 rounded-lg border border-neutral-200 object-contain p-1"
                    />
                  ) : null}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#262B3D] px-3 py-2 text-xs font-semibold hover:bg-[#161923]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAsset === "logo"
                      ? "Uploading..."
                      : "Upload Logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleAssetUpload(e, "logo")}
                    />
                  </label>
                </div>

                <div className="space-y-2 border-t border-[#262B3D] pt-4">
                  <Label>UPI QR Code (PNG/JPG, max 2MB)</Label>
                  {settings.upi_qr_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={settings.upi_qr_url}
                      alt="UPI QR"
                      className="h-36 w-36 rounded-lg border border-neutral-200 object-contain p-1"
                    />
                  ) : null}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#262B3D] px-3 py-2 text-xs font-semibold hover:bg-[#161923]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAsset === "upi_qr"
                      ? "Uploading..."
                      : "Upload UPI QR"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleAssetUpload(e, "upi_qr")}
                    />
                  </label>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="rules" className="mt-4">
          <Card className="max-w-xl border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Membership &amp; Reminder Preferences
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="warn-days">
                      Expiry Warning Window (Days)
                    </Label>
                    <Input
                      id="warn-days"
                      type="number"
                      min={1}
                      max={30}
                      value={expiryDays}
                      onChange={(e) => setExpiryDays(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="grace-days">
                      Payment Grace Period (Days)
                    </Label>
                    <Input
                      id="grace-days"
                      type="number"
                      min={0}
                      max={60}
                      value={graceDays}
                      onChange={(e) => setGraceDays(e.target.value)}
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 pt-2 text-sm">
                  <Checkbox
                    checked={autoReminders}
                    onCheckedChange={(checked) =>
                      setAutoReminders(checked === true)
                    }
                  />
                  Enable daily scheduled expiry &amp; overdue reminder queuing
                </label>

                <Button
                  type="submit"
                  disabled={savingSettings}
                  className="bg-[#F97316] text-white hover:bg-[#EA580C]"
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  {savingSettings ? "Saving..." : "Save Rules"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="holidays" className="mt-4">
          <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <CalendarOff className="h-4 w-4 text-[#F97316]" />
                  Automated Holiday Announcement (WhatsApp)
                </CardTitle>
                <Badge className="bg-[#10B981]/15 text-[#34D399]">
                  <MessageCircle className="mr-1 h-3.5 w-3.5" />
                  {activeWhatsAppCount} Active WhatsApp{" "}
                  {activeWhatsAppCount === 1 ? "Member" : "Members"}
                </Badge>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Enter how many days the gym will be closed. Every active member
                with WhatsApp notification consent will automatically receive the
                holiday announcement.
              </p>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSendHolidayAnnouncement}
                className="space-y-4 max-w-xl"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="holiday-days">
                      Number of Holiday Days *
                    </Label>
                    <Input
                      id="holiday-days"
                      type="number"
                      min={1}
                      max={60}
                      required
                      value={holidayDays}
                      onChange={(e) => setHolidayDays(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="holiday-start">Holiday Start Date *</Label>
                    <Input
                      id="holiday-start"
                      type="date"
                      required
                      value={holidayStartDate}
                      onChange={(e) => setHolidayStartDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="holiday-reason">
                    Occasion / Reason (Optional)
                  </Label>
                  <Input
                    id="holiday-reason"
                    value={holidayReason}
                    onChange={(e) => setHolidayReason(e.target.value)}
                    placeholder="e.g. Pongal Holidays, Diwali, Maintenance"
                  />
                </div>

                <div className="rounded-xl border border-[#262B3D] bg-[#161923] p-4 text-xs space-y-1.5">
                  <p className="font-bold uppercase tracking-wider text-[#F97316]">
                    Message Preview
                  </p>
                  <p className="text-[#F8FAFC] whitespace-pre-line">
                    {`Hi [Member Name],\n\n*${gymName} — Holiday Announcement*\n${holidayReason ? `Occasion: ${holidayReason}\n` : ""}The gym will be closed for *${parsedHolidayDays} ${parsedHolidayDays === 1 ? "day" : "days"}* starting *${formatDisplayDate(holidayStartDate)}*.\nWe will reopen on *${formatDisplayDate(holidayReopenDate)}*.\n\nThank you for training with ${gymName}!`}
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={sendingHoliday || activeWhatsAppCount === 0}
                  className="h-11 rounded-full bg-[#F97316] px-6 font-semibold text-white hover:bg-[#EA580C]"
                >
                  <Send className="mr-2 h-4 w-4" />
                  {sendingHoliday
                    ? "Sending Announcements..."
                    : `Send Holiday Message to ${activeWhatsAppCount} Active Members`}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trainers" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#94A3B8]">
              Trainers sign in using their Name and registered Password.
            </p>
            <Button
              onClick={() => setTrainerOpen(true)}
              className="h-11 bg-[#F97316] text-white hover:bg-[#EA580C] sm:h-9"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Create Trainer
            </Button>
          </div>

          <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardContent className="p-0">
              {/* Mobile Card List */}
              <div className="divide-y divide-[#262B3D] md:hidden">
                {trainers.map((t) => (
                  <div key={t.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#F8FAFC]">
                          {t.full_name}
                        </p>
                        <p className="text-xs text-[#94A3B8]">
                          {t.phone ?? "—"} · {t.email}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          Added {formatDisplayDate(t.created_at)}
                        </p>
                      </div>
                      <Badge
                        className={
                          t.is_active
                            ? "bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/15"
                            : "bg-neutral-200 text-[#94A3B8] hover:bg-neutral-200"
                        }
                      >
                        {t.is_active ? "Active" : "Deactivated"}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => setToggleTarget(t)}
                      className="h-11 w-full text-xs font-semibold"
                    >
                      <Power className="mr-1.5 h-4 w-4" />
                      {t.is_active ? "Deactivate Trainer" : "Activate Trainer"}
                    </Button>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
                      <th className="px-5 py-3.5 font-semibold">Trainer</th>
                      <th className="px-5 py-3.5 font-semibold">Contact</th>
                      <th className="px-5 py-3.5 font-semibold">Created</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262B3D]">
                    {trainers.map((t) => (
                      <tr key={t.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#F8FAFC]">
                            {t.full_name}
                          </p>
                          <p className="text-xs text-[#94A3B8]">
                            Login Name: {t.full_name}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#94A3B8]">
                          <p>{t.phone ?? "—"}</p>
                          <p>{t.email}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#94A3B8]">
                          {formatDisplayDate(t.created_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge
                            className={
                              t.is_active
                                ? "bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/15"
                                : "bg-neutral-200 text-[#94A3B8] hover:bg-neutral-200"
                            }
                          >
                            {t.is_active ? "Active" : "Deactivated"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setToggleTarget(t)}
                          >
                            <Power className="mr-1.5 h-3.5 w-3.5" />
                            {t.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="mt-4">
          <Card className="max-w-md border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <KeyRound className="h-4 w-4 text-[#F97316]" />
                Owner Password ({owner.email})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="new-pass">New Password</Label>
                  <Input
                    id="new-pass"
                    type="password"
                    minLength={6}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-pass">Confirm New Password</Label>
                  <Input
                    id="confirm-pass"
                    type="password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={updatingPassword}
                  className="bg-[#161923] text-white hover:bg-neutral-800"
                >
                  {updatingPassword ? "Updating..." : "Update Owner Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Trainer Dialog */}
      <Dialog open={trainerOpen} onOpenChange={setTrainerOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#F97316]" />
              Create Trainer Account
            </DialogTitle>
            <DialogDescription>
              The Trainer will sign in using their Name and this Password.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTrainer} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="tr-name">Trainer Name (Unique Login Name)</Label>
              <Input
                id="tr-name"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="e.g., Arjun"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tr-phone">Phone Number</Label>
                <Input
                  id="tr-phone"
                  required
                  maxLength={10}
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  placeholder="9876543212"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-email">Email</Label>
                <Input
                  id="tr-email"
                  type="email"
                  required
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  placeholder="arjun@mcfittrichy.in"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tr-pass">Password</Label>
              <Input
                id="tr-pass"
                type="password"
                minLength={6}
                required
                value={tPassword}
                onChange={(e) => setTPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTrainerOpen(false)}
                disabled={creatingTrainer}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingTrainer}
                className="bg-[#F97316] text-white hover:bg-[#EA580C]"
              >
                {creatingTrainer ? "Creating..." : "Create Trainer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Activate / Deactivate Trainer Confirmation */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={
          toggleTarget?.is_active
            ? "Deactivate Trainer?"
            : "Activate Trainer?"
        }
        description={
          toggleTarget?.is_active
            ? `Deactivate ${toggleTarget?.full_name}? They will immediately lose login access, while all historical payments they collected remain preserved.`
            : `Restore login access for ${toggleTarget?.full_name}?`
        }
        confirmLabel={toggleTarget?.is_active ? "Deactivate" : "Activate"}
        variant={toggleTarget?.is_active ? "destructive" : "default"}
        loading={toggling}
        onConfirm={handleConfirmToggleTrainer}
      />
    </div>
  );
}
