"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Database,
  Download,
  ImagePlus,
  KeyRound,
  Megaphone,
  MessageCircle,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  retryFailedAnnouncementAction,
  sendGeneralAnnouncementAction,
  toggleTrainerActiveAction,
  updateGymSettingsAction,
  uploadAnnouncementImageAction,
  uploadGymAssetAction,
} from "@/lib/settings/actions";
import { formatDisplayDate } from "@/lib/utils/format";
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
  remind_7d_enabled?: boolean;
  remind_3d_enabled?: boolean;
  remind_1d_enabled?: boolean;
}

export interface AnnouncementHistoryItem {
  id: string;
  title: string;
  message_body: string;
  image_url: string | null;
  total_eligible: number;
  created_at: string;
  counts: {
    queued: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
  };
}

export interface EligibleAnnouncementRecipient {
  id: string;
  fullName: string;
  phone: string;
}

interface SettingsClientProps {
  settings: GymSettingsRow;
  trainers: Profile[];
  owner: Profile;
  activeWhatsAppCount: number;
  eligibleRecipients: EligibleAnnouncementRecipient[];
  imageAnnouncementEnabled: boolean;
  announcements: AnnouncementHistoryItem[];
}

export function SettingsClient({
  settings,
  trainers,
  owner,
  activeWhatsAppCount,
  eligibleRecipients,
  imageAnnouncementEnabled,
  announcements,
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
  const [remind7d, setRemind7d] = useState(settings.remind_7d_enabled ?? true);
  const [remind3d, setRemind3d] = useState(settings.remind_3d_enabled ?? true);
  const [remind1d, setRemind1d] = useState(settings.remind_1d_enabled ?? false);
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

  // General WhatsApp Announcements state
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annImageUrl, setAnnImageUrl] = useState("");
  const [annImagePath, setAnnImagePath] = useState("");
  const [uploadingAnnImage, setUploadingAnnImage] = useState(false);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>(
    () => eligibleRecipients.map((r) => r.id)
  );
  const [confirmAnnOpen, setConfirmAnnOpen] = useState(false);
  const [sendingAnn, setSendingAnn] = useState(false);
  const [retryingAnnId, setRetryingAnnId] = useState<string | null>(null);

  const selectedRecipients = eligibleRecipients.filter((r) =>
    selectedRecipientIds.includes(r.id)
  );

  function toggleRecipient(id: string) {
    setSelectedRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleUploadAnnouncementImage(file: File) {
    if (!imageAnnouncementEnabled) {
      toast.error(
        "Image announcements are temporarily unavailable until an approved Meta image-header template is configured."
      );
      return;
    }
    setUploadingAnnImage(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadAnnouncementImageAction(fd);
    setUploadingAnnImage(false);

    if (res.error || !res.url) {
      toast.error(res.error ?? "Image upload failed.");
      return;
    }
    setAnnImageUrl(res.url);
    setAnnImagePath(res.storagePath ?? "");
    toast.success("Announcement image uploaded.");
  }

  function handleOpenConfirmAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (annTitle.trim().length < 2) {
      toast.error("Please enter an announcement title.");
      return;
    }
    if (annMessage.trim().length < 5) {
      toast.error("Please enter an announcement message.");
      return;
    }
    if (annImageUrl && !imageAnnouncementEnabled) {
      toast.error(
        "Image announcements are temporarily unavailable. Remove the image to send a text-only announcement."
      );
      return;
    }
    if (selectedRecipients.length === 0) {
      toast.error("Select at least one eligible recipient before sending.");
      return;
    }
    setConfirmAnnOpen(true);
  }

  async function handleConfirmSendAnnouncement() {
    setSendingAnn(true);
    const res = await sendGeneralAnnouncementAction({
      title: annTitle.trim(),
      message_body: annMessage.trim(),
      image_url: annImageUrl || null,
      image_storage_path: annImagePath || null,
      selected_member_ids: selectedRecipients.map((r) => r.id),
    });
    setSendingAnn(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    setConfirmAnnOpen(false);
    setAnnTitle("");
    setAnnMessage("");
    setAnnImageUrl("");
    setAnnImagePath("");

    if (res.warning) {
      toast.warning(res.warning, { duration: 7000 });
    } else {
      toast.success(
        `Announcement sent to ${res.sentCount ?? 0} of ${res.totalEligible ?? 0} selected recipients!`
      );
    }
    router.refresh();
  }

  async function handleRetryFailedAnnouncement(announcementId: string) {
    setRetryingAnnId(announcementId);
    const res = await retryFailedAnnouncementAction(announcementId);
    setRetryingAnnId(null);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    if ((res.failedCount ?? 0) > 0) {
      toast.warning(
        `Retried: ${res.sentCount ?? 0} sent, ${res.failedCount ?? 0} failed.${res.warning ? ` (${res.warning})` : ""}`
      );
    } else {
      toast.success(`Resent successfully to ${res.sentCount ?? 0} recipients.`);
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
      remind_7d_enabled: remind7d,
      remind_3d_enabled: remind3d,
      remind_1d_enabled: remind1d,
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
          <TabsTrigger value="announcements">WhatsApp Announcements</TabsTrigger>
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

                <label className="flex cursor-pointer items-center gap-2.5 pt-2 text-sm font-medium text-[#F8FAFC]">
                  <Checkbox
                    checked={autoReminders}
                    onCheckedChange={(checked) =>
                      setAutoReminders(checked === true)
                    }
                  />
                  Enable daily scheduled expiry reminders (WhatsApp Cloud API)
                </label>

                <div className="space-y-2.5 rounded-xl border border-[#262B3D] bg-[#161923] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    Expiry Reminder Intervals
                  </p>
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-[#F8FAFC]">
                    <span>7-day before expiry reminder (Default: ON)</span>
                    <Checkbox
                      checked={remind7d}
                      onCheckedChange={(checked) =>
                        setRemind7d(checked === true)
                      }
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-[#F8FAFC]">
                    <span>3-day before expiry reminder (Default: ON)</span>
                    <Checkbox
                      checked={remind3d}
                      onCheckedChange={(checked) =>
                        setRemind3d(checked === true)
                      }
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-[#94A3B8]">
                    <span>1-day before expiry reminder (Default: OFF)</span>
                    <Checkbox
                      checked={remind1d}
                      onCheckedChange={(checked) =>
                        setRemind1d(checked === true)
                      }
                    />
                  </label>
                </div>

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

          <Card className="max-w-lg border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Database className="h-4 w-4 text-[#10B981]" />
                Database Keep-Alive &amp; Full Backup (Free Plan Protection)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-[#94A3B8]">
              <p>
                A daily scheduled job runs every morning at{" "}
                <strong className="text-[#F8FAFC]">8:30 AM IST</strong> to keep
                Supabase active and check expiring memberships. Because
                Supabase&apos;s Free plan does not include automatic daily
                backups, download a full JSON backup here regularly.
              </p>
              <a href="/api/settings/backup">
                <Button
                  type="button"
                  className="h-10 rounded-full bg-[#10B981] px-5 font-semibold text-white hover:bg-[#059669]"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Full Database Backup (JSON)
                </Button>
              </a>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="announcements" className="mt-4 space-y-6">
          <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <Megaphone className="h-4 w-4 text-[#F97316]" />
                  WhatsApp Announcements
                </CardTitle>
                <Badge className="bg-[#10B981]/15 text-[#34D399]">
                  <MessageCircle className="mr-1 h-3.5 w-3.5" />
                  {activeWhatsAppCount} Eligible Active{" "}
                  {activeWhatsAppCount === 1 ? "Member" : "Members"}
                </Badge>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Send general gym announcements (holidays, maintenance notices,
                schedule updates, or events) individually to eligible active
                members via MC FIT TRICHY&apos;s WhatsApp Business number.
              </p>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleOpenConfirmAnnouncement}
                className="max-w-2xl space-y-5"
              >
                {/* 1. Announcement Title */}
                <div className="space-y-1.5">
                  <Label htmlFor="ann-title">Announcement Title *</Label>
                  <Input
                    id="ann-title"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g. Pongal Holiday Notice, Gym Timing Update"
                  />
                </div>

                {/* 2. Large Message Text Box */}
                <div className="space-y-1.5">
                  <Label htmlFor="ann-message">Announcement Message *</Label>
                  <Textarea
                    id="ann-message"
                    rows={6}
                    required
                    value={annMessage}
                    onChange={(e) => setAnnMessage(e.target.value)}
                    placeholder="Dear Members,&#10;&#10;Type your announcement here..."
                  />
                </div>

                {/* 3. Optional Image Attachment (Disabled until image-header template is approved) */}
                <div className="space-y-2">
                  <Label>
                    Image Attachment{" "}
                    {imageAnnouncementEnabled
                      ? "(JPG, PNG, WebP · Max 5 MB)"
                      : "(Temporarily Unavailable)"}
                  </Label>
                  {!imageAnnouncementEnabled ? (
                    <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FCD34D]">
                      Image announcements are temporarily unavailable until an
                      approved Meta image-header template is configured. Text-only
                      announcements via{" "}
                      <span className="font-semibold">gym_announcement</span>{" "}
                      are active.
                    </div>
                  ) : null}
                  {annImageUrl ? (
                    <div className="flex flex-col gap-3 rounded-xl border border-[#262B3D] bg-[#161923] p-3 sm:flex-row sm:items-center sm:justify-between">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={annImageUrl}
                        alt="Announcement preview"
                        className="h-28 w-44 rounded-lg border border-[#262B3D] object-cover"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setAnnImageUrl("");
                            setAnnImagePath("");
                          }}
                          className="rounded-full border-[#E11D48]/40 text-[#FDA4AF] hover:bg-[#E11D48]/15"
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ) : imageAnnouncementEnabled ? (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#262B3D] bg-[#161923]/60 px-4 py-6 text-xs font-semibold text-[#94A3B8] transition hover:border-[#F97316]/60 hover:text-[#F8FAFC]">
                      <ImagePlus className="h-4 w-4 text-[#F97316]" />
                      {uploadingAnnImage
                        ? "Uploading image..."
                        : "Click to upload an optional image"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingAnnImage}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadAnnouncementImage(file);
                        }}
                      />
                    </label>
                  ) : null}
                </div>

                {/* 4. Recipient Selection & Safety */}
                <div className="space-y-3 rounded-xl border border-[#262B3D] bg-[#161923] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">
                        Select Recipients ({selectedRecipients.length} of{" "}
                        {eligibleRecipients.length} eligible)
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Only active, consented members with valid WhatsApp
                        numbers are listed.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSelectedRecipientIds(
                            eligibleRecipients.map((r) => r.id)
                          )
                        }
                        className="h-7 rounded-full border-[#262B3D] px-2.5 text-[11px]"
                      >
                        Select All
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRecipientIds([])}
                        className="h-7 rounded-full border-[#262B3D] px-2.5 text-[11px]"
                      >
                        Clear
                      </Button>
                    </div>
                  </div>

                  {eligibleRecipients.length > 0 ? (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                      {eligibleRecipients.map((recipient) => {
                        const checked = selectedRecipientIds.includes(
                          recipient.id
                        );
                        return (
                          <label
                            key={recipient.id}
                            className="flex cursor-pointer items-center justify-between rounded-lg border border-[#262B3D]/80 bg-[#11131C] px-3 py-2 hover:border-[#F97316]/40"
                          >
                            <div className="flex items-center gap-2.5">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() =>
                                  toggleRecipient(recipient.id)
                                }
                              />
                              <span className="font-medium text-[#F8FAFC]">
                                {recipient.fullName}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#94A3B8]">
                              {recipient.phone}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[#94A3B8]">
                      No eligible active members with WhatsApp consent found.
                    </p>
                  )}
                </div>

                {/* 5. SEND ANNOUNCEMENT Button */}
                <Button
                  type="submit"
                  disabled={
                    sendingAnn ||
                    uploadingAnnImage ||
                    selectedRecipients.length === 0 ||
                    Boolean(annImageUrl && !imageAnnouncementEnabled)
                  }
                  className="h-11 rounded-full bg-[#F97316] px-6 font-bold text-white hover:bg-[#EA580C]"
                >
                  <Send className="mr-2 h-4 w-4" />
                  SEND ANNOUNCEMENT ({selectedRecipients.length})
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Delivery Tracking History */}
          {announcements.length > 0 ? (
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardHeader>
                <CardTitle className="text-base font-bold">
                  Announcement Delivery Tracking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="space-y-3 rounded-xl border border-[#262B3D] bg-[#161923] p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-bold text-[#F8FAFC]">{a.title}</p>
                        <p className="mt-1 whitespace-pre-line text-xs text-[#94A3B8]">
                          {a.message_body}
                        </p>
                        <p className="mt-1 text-[11px] text-[#94A3B8]">
                          Sent {formatDisplayDate(a.created_at)}
                        </p>
                      </div>
                      {a.counts.failed > 0 || a.counts.queued > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={retryingAnnId === a.id}
                          onClick={() => handleRetryFailedAnnouncement(a.id)}
                          className="shrink-0 rounded-full border-[#F97316]/50 text-[#F97316] hover:bg-[#F97316]/15"
                        >
                          <RefreshCw
                            className={`mr-1.5 h-3.5 w-3.5 ${
                              retryingAnnId === a.id ? "animate-spin" : ""
                            }`}
                          />
                          Resend Failed ({a.counts.failed + a.counts.queued})
                        </Button>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Eligible</p>
                        <p className="font-bold text-[#F8FAFC]">
                          {a.total_eligible}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Queued</p>
                        <p className="font-bold text-[#FCD34D]">
                          {a.counts.queued}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Sent</p>
                        <p className="font-bold text-[#E0E7FF]">
                          {a.counts.sent}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Delivered</p>
                        <p className="font-bold text-[#34D399]">
                          {a.counts.delivered}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Read</p>
                        <p className="font-bold text-[#10B981]">
                          {a.counts.read}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#262B3D] bg-[#11131C] p-2">
                        <p className="text-[10px] text-[#94A3B8]">Failed</p>
                        <p className="font-bold text-[#FDA4AF]">
                          {a.counts.failed}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Confirmation Dialog before sending */}
          <Dialog open={confirmAnnOpen} onOpenChange={setConfirmAnnOpen}>
            <DialogContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC] sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Confirm WhatsApp Announcement</DialogTitle>
                <DialogDescription className="text-[#94A3B8]">
                  This will send individually to{" "}
                  <strong className="text-[#10B981]">
                    {selectedRecipients.length} selected{" "}
                    {selectedRecipients.length === 1 ? "recipient" : "recipients"}
                  </strong>
                  .
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 rounded-xl border border-[#262B3D] bg-[#161923] p-4 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                    Recipients ({selectedRecipients.length})
                  </p>
                  <p className="mt-1 text-xs text-[#E0E7FF]">
                    {selectedRecipients
                      .map((r) => `${r.fullName} (${r.phone})`)
                      .join(", ")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                    Title
                  </p>
                  <p className="font-bold text-[#F8FAFC]">{annTitle}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                    Message
                  </p>
                  <p className="whitespace-pre-line text-xs text-[#E0E7FF]">
                    {annMessage}
                  </p>
                </div>
                {annImageUrl ? (
                  <div>
                    <p className="mb-1 text-[11px] font-semibold uppercase text-[#94A3B8]">
                      Image Attachment
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={annImageUrl}
                      alt="Announcement confirmation preview"
                      className="h-32 w-full rounded-lg border border-[#262B3D] object-cover"
                    />
                  </div>
                ) : null}
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmAnnOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={sendingAnn}
                  onClick={handleConfirmSendAnnouncement}
                  className="bg-[#F97316] font-semibold text-white hover:bg-[#EA580C]"
                >
                  <Send className="mr-1.5 h-4 w-4" />
                  {sendingAnn ? "Sending..." : "Confirm & Send"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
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

          <Card className="max-w-lg border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Database className="h-4 w-4 text-[#10B981]" />
                Database Keep-Alive &amp; Full Backup (Free Plan Protection)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-[#94A3B8]">
              <p>
                A daily scheduled job runs every morning at{" "}
                <strong className="text-[#F8FAFC]">8:30 AM IST</strong> to keep
                Supabase active and check expiring memberships. Because
                Supabase&apos;s Free plan does not include automatic daily
                backups, download a full JSON backup here regularly.
              </p>
              <a href="/api/settings/backup">
                <Button
                  type="button"
                  className="h-10 rounded-full bg-[#10B981] px-5 font-semibold text-white hover:bg-[#059669]"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Full Database Backup (JSON)
                </Button>
              </a>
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
