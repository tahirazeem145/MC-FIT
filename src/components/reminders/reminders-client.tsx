"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Info,
  MessageCircle,
  Receipt,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import {
  confirmReminderSentManuallyAction,
  logManualReminderAction,
  retryExpiryReminderAction,
} from "@/lib/reminders/actions";
import type {
  ReceiptAwaitingShareItem,
  ReminderCandidate,
  ReminderHistoryItem,
  RemindersPageData,
} from "@/lib/reminders/queries";
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils";

interface RemindersClientProps {
  stats: RemindersPageData["stats"];
  candidates: ReminderCandidate[];
  receiptsAwaiting: ReceiptAwaitingShareItem[];
  history: ReminderHistoryItem[];
  autoRemindersEnabled: boolean;
}

type CategoryFilter =
  | "all"
  | "expiring_3d"
  | "expiring_tomorrow"
  | "expired"
  | "payment_due";

export function RemindersClient({
  stats,
  candidates,
  receiptsAwaiting,
  history,
  autoRemindersEnabled,
}: RemindersClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ReminderCandidate | null>(null);
  const [messageText, setMessageText] = useState("");
  const [activeReminderId, setActiveReminderId] = useState<string | null>(null);
  const [openedWhatsApp, setOpenedWhatsApp] = useState(false);
  const [sending, setSending] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  async function handleRetryExpiryReminder(reminderId: string) {
    setRetryingId(reminderId);
    const res = await retryExpiryReminderAction(reminderId);
    setRetryingId(null);

    if (res.status === "sent") {
      toast.success("Expiry reminder sent via WhatsApp Cloud API.");
    } else if (res.status === "queued") {
      toast.info(res.error ?? "Reminder remains queued until template is approved.");
    } else if (res.status === "skipped") {
      toast.info(res.error ?? "Skipped.");
    } else {
      toast.error(res.error ?? "Failed to send reminder.");
    }
    router.refresh();
  }

  const q = search.trim().toLowerCase();

  const filteredCandidates = candidates.filter((c) => {
    const matchesCategory = filter === "all" || c.category === filter;
    const matchesSearch =
      !q ||
      c.member_name.toLowerCase().includes(q) ||
      c.member_phone.includes(q);
    return matchesCategory && matchesSearch;
  });

  const filteredReceipts = receiptsAwaiting.filter(
    (r) =>
      !q ||
      r.member_name.toLowerCase().includes(q) ||
      r.member_phone.includes(q) ||
      r.bill_number.toLowerCase().includes(q)
  );

  const filteredHistory = history.filter(
    (h) =>
      !q ||
      h.member_name.toLowerCase().includes(q) ||
      h.member_phone.includes(q)
  );

  function openCompose(candidate: ReminderCandidate) {
    setSelected(candidate);
    setMessageText(candidate.default_message);
    setActiveReminderId(candidate.reminder_id);
    setOpenedWhatsApp(false);
  }

  async function handleOpenWhatsApp() {
    if (!selected) return;
    setSending(true);
    const res = await logManualReminderAction({
      reminder_id: activeReminderId,
      member_id: selected.member_id,
      membership_id: selected.membership_id,
      reminder_type: selected.reminder_type,
      message_body: messageText,
    });
    setSending(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    if (res.reminderId) {
      setActiveReminderId(res.reminderId);
    }

    const url = buildWhatsAppUrl(selected.member_phone, messageText);
    window.open(url, "_blank", "noopener,noreferrer");
    setOpenedWhatsApp(true);
    toast.info(
      "WhatsApp opened (status: Prepared). Confirm below after sending."
    );
  }

  async function handleConfirmSentManually() {
    if (!activeReminderId) return;
    setSending(true);
    const res = await confirmReminderSentManuallyAction(activeReminderId);
    setSending(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Reminder marked as Sent Manually.");
    setSelected(null);
    router.refresh();
  }

  function renderStatusBadge(status: ReminderCandidate["status"]) {
    const map: Record<ReminderCandidate["status"], { label: string; cls: string }> = {
      pending: {
        label: "Pending",
        cls: "bg-[#F59E0B]/15 text-[#FCD34D]",
      },
      prepared: {
        label: "Prepared",
        cls: "bg-[#E0E7FF]/15 text-[#E0E7FF]",
      },
      sent_manually: {
        label: "Sent Manually",
        cls: "bg-[#10B981]/15 text-[#34D399]",
      },
      expired: {
        label: "Expired",
        cls: "bg-[#E11D48]/15 text-[#FDA4AF]",
      },
    };
    const item = map[status] ?? {
      label: String(status).replace(/_/g, " "),
      cls: "bg-[#161923] text-[#94A3B8]",
    };
    return <Badge className={item.cls}>{item.label}</Badge>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
          WhatsApp Automation &amp; Reminders
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Zero-API-cost, staff-reviewed WhatsApp click-to-chat workflow for
          payment receipts and expiry reminders
        </p>
      </div>

      {/* Zero-Cost Honest Status Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#262B3D] bg-[#11131C]/95 p-4 text-xs text-[#94A3B8]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
        <div>
          <p className="font-semibold text-[#F8FAFC]">
            Zero-Cost Staff-Controlled WhatsApp (wa.me) · Daily Expiry Scan:{" "}
            {autoRemindersEnabled ? "Enabled (IST)" : "Off"}
          </p>
          <p className="mt-0.5">
            All messages open in official WhatsApp (wa.me) so staff review and
            send manually with zero per-message fees. Status updates to{" "}
            <em>Sent Manually</em> only after staff confirms.
          </p>
        </div>
      </div>

      {/* WhatsApp Automation KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Total Pending
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#F8FAFC]">
            {stats.totalPending}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Expiring in 3 Days
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#F97316]">
            {stats.expiring3Days}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Expiring Tomorrow
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#FCD34D]">
            {stats.expiringTomorrow}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Expired
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#E11D48]">
            {stats.expiredCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Receipts Awaiting
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#8B5CF6]">
            {stats.receiptsAwaitingCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
            Sent Manually
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#10B981]">
            {stats.sentManuallyCount}
          </p>
        </Card>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
        <Input
          placeholder="Search by customer name, phone, or bill #..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <Tabs defaultValue="send">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          <TabsTrigger value="send">
            Expiry &amp; Due Reminders ({filteredCandidates.length})
          </TabsTrigger>
          <TabsTrigger value="receipts">
            Receipts Awaiting Sharing ({filteredReceipts.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            Reminder History ({filteredHistory.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Expiry & Due Reminders */}
        <TabsContent value="send" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#262B3D] bg-[#161923] p-1.5 sm:w-fit sm:rounded-full">
            {[
              { id: "all", label: `All (${candidates.length})` },
              {
                id: "expiring_3d",
                label: `3 Days (${stats.expiring3Days})`,
              },
              {
                id: "expiring_tomorrow",
                label: `Tomorrow (${stats.expiringTomorrow})`,
              },
              {
                id: "expired",
                label: `Expired (${stats.expiredCount})`,
              },
              {
                id: "payment_due",
                label: `Payment Due (${candidates.filter((c) => c.category === "payment_due").length})`,
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id as CategoryFilter)}
                className={cn(
                  "min-h-8 flex-1 sm:flex-initial rounded-xl sm:rounded-full px-3 py-1.5 text-xs font-semibold transition",
                  filter === opt.id
                    ? "bg-[#F97316] text-white shadow-xs"
                    : "text-[#94A3B8] hover:text-[#F8FAFC]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredCandidates.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No reminders found"
              description="No members match this filter or search query."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-[#262B3D]">
                  {filteredCandidates.map((item) => (
                    <div
                      key={`${item.membership_id}-${item.reminder_type}`}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#F8FAFC]">
                            {item.member_name}
                          </p>
                          <span className="font-mono text-xs text-[#94A3B8]">
                            {item.member_phone}
                          </span>
                          {renderStatusBadge(item.status)}
                          <Badge
                            variant="outline"
                            className="border-[#262B3D] text-[10px] text-[#E0E7FF]"
                          >
                            {item.category === "payment_due"
                              ? `Due ${formatINR(item.outstanding_amount)}`
                              : item.category === "expired"
                                ? `Expired ${formatDisplayDate(item.end_date)}`
                                : `Expires ${formatDisplayDate(item.end_date)}`}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-xs text-[#94A3B8]">
                          {item.default_message}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {item.reminder_id && item.status === "prepared" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              const r = await confirmReminderSentManuallyAction(
                                item.reminder_id!
                              );
                              if (!r.error) {
                                toast.success("Marked as Sent Manually.");
                                router.refresh();
                              }
                            }}
                            className="h-9 border-[#F97316]/50 text-[#F97316]"
                          >
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Confirm Sent
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          onClick={() => openCompose(item)}
                          className="h-10 w-full shrink-0 rounded-full bg-[#10B981] px-4 text-white hover:bg-[#059669] sm:h-9 sm:w-auto"
                        >
                          <MessageCircle className="mr-1.5 h-4 w-4" />
                          Send on WhatsApp
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 2: Receipts Awaiting Sharing */}
        <TabsContent value="receipts" className="mt-4">
          {filteredReceipts.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="All receipts shared"
              description="Every generated payment receipt has been shared on WhatsApp."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-[#262B3D]">
                  {filteredReceipts.map((r) => (
                    <div
                      key={r.bill_id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#F97316]">
                            {r.bill_number}
                          </span>
                          <p className="font-semibold text-[#F8FAFC]">
                            {r.member_name}
                          </p>
                          <span className="font-mono text-xs text-[#94A3B8]">
                            {r.member_phone}
                          </span>
                          <Badge className="bg-[#F59E0B]/15 text-[#FCD34D]">
                            <Clock className="mr-1 h-3 w-3" />
                            Awaiting Share
                          </Badge>
                        </div>
                        <p className="text-xs text-[#94A3B8]">
                          {r.plan_name} · {formatINR(r.amount)} ·{" "}
                          {formatDisplayDate(r.payment_date)}
                        </p>
                      </div>

                      <Link href={`/payments/bills/${r.bill_id}`}>
                        <Button
                          size="sm"
                          className="h-10 w-full rounded-full bg-[#10B981] px-4 text-white hover:bg-[#059669] sm:h-9 sm:w-auto"
                        >
                          <MessageCircle className="mr-1.5 h-4 w-4" />
                          Share Receipt on WhatsApp
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 3: Reminder History */}
        <TabsContent value="history" className="mt-4">
          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={History}
              title="No reminder history yet"
              description="Prepared and manually sent reminders will be logged here."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-[#262B3D]">
                  {filteredHistory.map((h) => (
                    <div key={h.id} className="space-y-1.5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {h.member_name}
                          </span>
                          <span className="font-mono text-xs text-[#94A3B8]">
                            {h.member_phone}
                          </span>
                          <Badge
                            variant="outline"
                            className="border-[#262B3D] text-[10px] uppercase text-[#94A3B8]"
                          >
                            {h.reminder_type.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <Badge
                          className={cn(
                            "text-[10px] uppercase",
                            h.delivery_status === "sent_manually"
                              ? "bg-[#10B981]/15 text-[#34D399]"
                              : h.delivery_status === "prepared" ||
                                  h.delivery_status === "opened"
                                ? "bg-[#E0E7FF]/15 text-[#E0E7FF]"
                                : h.delivery_status === "expired"
                                  ? "bg-[#E11D48]/15 text-[#FDA4AF]"
                                  : "bg-[#F59E0B]/15 text-[#FCD34D]"
                          )}
                        >
                          {h.delivery_status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#94A3B8]">{h.message_body}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-[#94A3B8]">
                          {formatDisplayDate(h.sent_at)} · By {h.sent_by_name}
                        </p>
                        {h.channel === "whatsapp_api" &&
                        (h.delivery_status === "failed" ||
                          h.delivery_status === "queued") ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={retryingId === h.id}
                            onClick={() => handleRetryExpiryReminder(h.id)}
                            className="h-7 rounded-full border-[#F97316]/50 px-3 text-xs text-[#F97316]"
                          >
                            {retryingId === h.id ? "Retrying..." : "Retry"}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Compose & Manual Confirmation Dialog */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC] sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Review &amp; Send WhatsApp Reminder</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Review the message for{" "}
              <strong className="text-[#F8FAFC]">{selected?.member_name}</strong>{" "}
              ({selected?.member_phone}), send in WhatsApp, then confirm.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Textarea
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
            />
            <p className="text-[11px] text-[#94A3B8]">
              Zero API cost: opens official wa.me click-to-chat. Staff must send
              manually in WhatsApp.
            </p>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              type="button"
              disabled={sending || messageText.trim().length < 3}
              onClick={handleOpenWhatsApp}
              className="h-11 w-full rounded-full bg-[#10B981] font-semibold text-white hover:bg-[#059669]"
            >
              <ExternalLink className="mr-1.5 h-4 w-4" />
              {sending ? "Opening..." : "Open WhatsApp (wa.me)"}
            </Button>
            {openedWhatsApp && activeReminderId ? (
              <Button
                type="button"
                variant="outline"
                disabled={sending}
                onClick={handleConfirmSentManually}
                className="h-10 w-full rounded-full border-[#F97316]/50 bg-[#F97316]/15 font-semibold text-[#F97316] hover:bg-[#F97316]/25"
              >
                <Send className="mr-1.5 h-4 w-4" />
                Confirm: I Sent This Reminder on WhatsApp
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
