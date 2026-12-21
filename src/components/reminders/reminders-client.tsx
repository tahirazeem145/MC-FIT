"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, History, Info, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { logManualReminderAction } from "@/lib/reminders/actions";
import type {
  ReminderCandidate,
  ReminderHistoryItem,
} from "@/lib/reminders/queries";
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils";

interface RemindersClientProps {
  candidates: ReminderCandidate[];
  history: ReminderHistoryItem[];
  autoRemindersEnabled: boolean;
}

export function RemindersClient({
  candidates,
  history,
  autoRemindersEnabled,
}: RemindersClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<
    "all" | "expiring" | "expired" | "payment_due"
  >("all");
  const [selected, setSelected] = useState<ReminderCandidate | null>(null);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  const filtered = candidates.filter(
    (c) => filter === "all" || c.category === filter
  );

  function openCompose(candidate: ReminderCandidate) {
    setSelected(candidate);
    setMessageText(candidate.default_message);
  }

  async function handleSendWhatsApp() {
    if (!selected) return;
    setSending(true);
    const res = await logManualReminderAction({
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

    const url = buildWhatsAppUrl(selected.member_phone, messageText);
    window.open(url, "_blank", "noopener,noreferrer");
    toast.success("WhatsApp opened and reminder logged as 'Opened'.");
    setSelected(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
          WhatsApp Reminders
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Send expiry and pending payment reminders via WhatsApp and track
          communication history
        </p>
      </div>

      {/* Honest status banner */}
      <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-[#11131C]/95 p-4 text-xs text-[#94A3B8] shadow-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
        <div>
          <p className="font-semibold text-[#F8FAFC]">
            Manual WhatsApp Click-to-Chat Active · Automated Cloud API:{" "}
            {autoRemindersEnabled ? "Queuing Enabled" : "Off"}
          </p>
          <p className="mt-0.5">
            Clicking &ldquo;Send WhatsApp&rdquo; opens WhatsApp with a
            prefilled message and logs the attempt as <em>Opened</em>. Official
            WhatsApp Business Cloud API delivery tracking requires Meta API
            credentials in environment variables.
          </p>
        </div>
      </div>

      <Tabs defaultValue="send">
        <TabsList>
          <TabsTrigger value="send">
            Action Needed ({candidates.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            Reminder History ({history.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="send" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-[#161923] p-1 sm:w-fit">
            {[
              { id: "all", label: `All (${candidates.length})` },
              {
                id: "expiring",
                label: `Expiring Soon (${candidates.filter((c) => c.category === "expiring").length})`,
              },
              {
                id: "expired",
                label: `Expired (${candidates.filter((c) => c.category === "expired").length})`,
              },
              {
                id: "payment_due",
                label: `Payment Due (${candidates.filter((c) => c.category === "payment_due").length})`,
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setFilter(
                    opt.id as "all" | "expiring" | "expired" | "payment_due"
                  )
                }
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  filter === opt.id
                    ? "bg-[#161923] text-white shadow-xs"
                    : "text-[#94A3B8] hover:text-[#F8FAFC]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No reminders needed"
              description="No members match this reminder category right now."
            />
          ) : (
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardContent className="p-0">
                <div className="divide-y divide-[#262B3D]">
                  {filtered.map((item) => (
                    <div
                      key={`${item.membership_id}-${item.reminder_type}`}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#F8FAFC]">
                            {item.member_name}
                          </p>
                          <span className="text-xs text-[#94A3B8]">
                            {item.member_phone}
                          </span>
                          <Badge
                            className={cn(
                              "text-[10px]",
                              item.category === "expired"
                                ? "bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48]/15"
                                : item.category === "expiring"
                                  ? "bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/15"
                                  : "bg-orange-100 text-[#F97316] hover:bg-orange-100"
                            )}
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

                      <Button
                        size="sm"
                        onClick={() => openCompose(item)}
                        className="h-11 w-full shrink-0 bg-[#16A34A] text-white hover:bg-emerald-700 sm:h-9 sm:w-auto"
                      >
                        <MessageCircle className="mr-1.5 h-4 w-4" />
                        Send WhatsApp
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No reminder history yet"
              description="Sent or queued reminders will be logged here."
            />
          ) : (
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#262B3D] md:hidden">
                  {history.map((h) => (
                    <div key={h.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#F8FAFC]">
                            {h.member_name}
                          </p>
                          <p className="text-xs text-[#94A3B8]">
                            {h.member_phone} · {h.reminder_type.replace("_", " ")}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs capitalize">
                          {h.delivery_status}
                        </Badge>
                      </div>
                      <p className="line-clamp-2 text-xs text-[#94A3B8]">
                        {h.message_body}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {h.sent_by_name} · {formatDisplayDate(h.sent_at)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
                        <th className="px-5 py-3.5 font-semibold">Member</th>
                        <th className="px-5 py-3.5 font-semibold">Type</th>
                        <th className="px-5 py-3.5 font-semibold">Message</th>
                        <th className="px-5 py-3.5 font-semibold">Sent By</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262B3D]">
                      {history.map((h) => (
                        <tr key={h.id} className="hover:bg-[#161923]">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#F8FAFC]">
                              {h.member_name}
                            </p>
                            <p className="text-xs text-[#94A3B8]">
                              {h.member_phone}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs capitalize text-[#E0E7FF]">
                            {h.reminder_type.replace("_", " ")}
                          </td>
                          <td className="max-w-xs truncate px-5 py-3.5 text-xs text-[#94A3B8]">
                            {h.message_body}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#94A3B8]">
                            {h.sent_by_name}
                            <p className="text-[11px] text-[#94A3B8]">
                              {formatDisplayDate(h.sent_at)}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge variant="outline" className="text-xs capitalize">
                              {h.delivery_status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Compose & Send WhatsApp Dialog */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              Send WhatsApp to {selected?.member_name}
            </DialogTitle>
            <DialogDescription>
              Review or customize the message before opening WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelected(null)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={sending || !messageText.trim()}
              onClick={handleSendWhatsApp}
              className="bg-[#16A34A] text-white hover:bg-emerald-700"
            >
              <Send className="mr-1.5 h-4 w-4" />
              {sending ? "Opening..." : "Open WhatsApp & Log"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
