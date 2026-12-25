"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { markReceiptSharedAction } from "@/lib/payments/actions";
import {
  resolveBillCreatorDisplay,
  type BillCreatorInput,
} from "@/lib/payments/bill-creator";
import type { BillSnapshot } from "@/types/bill";
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
} from "@/lib/utils/format";

function normalizeWhatsAppDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return normalized ? `+${normalized}` : phone;
}

export function ReceiptViewClient({
  billId,
  data,
  creator,
}: {
  billId: string;
  data: BillSnapshot;
  creator?: BillCreatorInput;
}) {
  const creatorInfo = resolveBillCreatorDisplay({
    ...creator,
    snapshot: data,
  });
  const router = useRouter();
  const [preparing, setPreparing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [openedWhatsApp, setOpenedWhatsApp] = useState(false);
  const [markingShared, setMarkingShared] = useState(false);

  const detectedPhone = normalizeWhatsAppDisplay(data.member_phone);

  async function handleOpenShareDialog() {
    setPreparing(true);
    setOpenedWhatsApp(false);
    try {
      const res = await fetch(`/api/receipts/${billId}/share`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => ({}))) as {
        signedUrl?: string;
        error?: string;
      };

      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error ?? "Could not prepare PDF receipt link.");
      }

      const prefilled = [
        `*${data.gym_name} — Payment Receipt*`,
        `Hi ${data.member_name},`,
        `Thank you for your payment of *${formatINR(data.current_payment)}* (${data.payment_method.toUpperCase()}).`,
        `Bill No: *${data.bill_number}*`,
        `Plan: ${data.plan_name} (${formatDisplayDate(data.start_date)} to ${formatDisplayDate(data.end_date)})`,
        `Date: ${formatDisplayDate(data.payment_date)}`,
        `Outstanding Balance: *${formatINR(data.outstanding_balance)}*`,
        ``,
        `Download your PDF Receipt (valid 24 hours):`,
        json.signedUrl,
      ].join("\n");

      setMessageText(prefilled);
      setConfirmOpen(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to prepare receipt link."
      );
    } finally {
      setPreparing(false);
    }
  }

  function handleOpenWhatsApp() {
    window.open(
      buildWhatsAppUrl(data.member_phone, messageText),
      "_blank",
      "noopener,noreferrer"
    );
    setOpenedWhatsApp(true);
    toast.info("WhatsApp opened. Review & send the message, then confirm below.");
  }

  async function handleMarkShared() {
    setMarkingShared(true);
    const res = await markReceiptSharedAction(billId);
    setMarkingShared(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Receipt marked as shared on WhatsApp.");
    setConfirmOpen(false);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Action Bar (hidden when printing) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between print:hidden">
        <Link href="/payments">
          <Button
            variant="outline"
            className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] text-[#F8FAFC] hover:bg-[#1E2331] sm:w-auto"
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Payments
          </Button>
        </Link>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <a href={`/api/receipts/${billId}`}>
            <Button className="h-10 w-full rounded-full bg-[#F97316] px-4 font-semibold text-white hover:bg-[#EA580C] sm:w-auto">
              <Download className="mr-1.5 h-4 w-4" />
              Download PDF
            </Button>
          </a>
          <Button
            variant="outline"
            onClick={() => window.print()}
            className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] text-[#F8FAFC] hover:bg-[#1E2331] sm:w-auto"
          >
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
          <Button
            variant="outline"
            onClick={handleOpenShareDialog}
            disabled={preparing}
            className="h-10 w-full rounded-full border-[#10B981]/50 bg-[#10B981]/15 px-4 font-semibold text-[#34D399] hover:bg-[#10B981]/25 sm:w-auto"
          >
            {preparing ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle className="mr-1.5 h-4 w-4" />
            )}
            {preparing ? "Preparing Link..." : "Share Receipt on WhatsApp"}
          </Button>
        </div>
      </div>

      {/* Staff Review & Manual WhatsApp Share Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#F8FAFC]">
              <MessageCircle className="h-5 w-5 text-[#10B981]" />
              Share Receipt on WhatsApp
            </DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Review the message and expiring PDF link for{" "}
              <span className="font-semibold text-[#F8FAFC]">
                {data.member_name} ({detectedPhone})
              </span>
              . Staff must review and send manually in WhatsApp.
            </DialogDescription>
          </DialogHeader>

          <Textarea
            rows={9}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="font-sans text-xs"
          />

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              type="button"
              onClick={handleOpenWhatsApp}
              className="h-11 w-full rounded-full bg-[#10B981] font-semibold text-white hover:bg-[#059669]"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Open WhatsApp ({detectedPhone})
            </Button>
            {openedWhatsApp ? (
              <Button
                type="button"
                variant="outline"
                disabled={markingShared}
                onClick={handleMarkShared}
                className="h-10 w-full rounded-full border-[#F97316]/50 bg-[#F97316]/15 font-semibold text-[#F97316] hover:bg-[#F97316]/25"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {markingShared
                  ? "Saving..."
                  : "Confirm: I Sent This Receipt on WhatsApp"}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Card */}
      <Card className="print:border-0 print:bg-white print:text-black print:shadow-none">
        <CardContent className="p-6 sm:p-10">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b-2 border-[#F97316] pb-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              {data.gym_logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.gym_logo_url}
                  alt={data.gym_name}
                  className="h-12 w-16 rounded-lg object-contain"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/mcfit-logo.jpg"
                  alt={data.gym_name}
                  className="h-12 w-16 rounded-lg object-contain"
                />
              )}
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#F8FAFC] print:text-black">
                  {data.gym_name}
                </h1>
                <p className="text-xs text-[#94A3B8] print:text-neutral-600">
                  {data.gym_address}
                </p>
                {data.gym_phone ? (
                  <p className="text-xs text-[#94A3B8] print:text-neutral-600">
                    Ph: {data.gym_phone}
                    {data.gym_email ? ` · ${data.gym_email}` : ""}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Payment Receipt
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[#F8FAFC] print:text-black">
                {data.bill_number}
              </p>
              <p className="text-xs text-[#94A3B8] print:text-neutral-600">
                Date: {formatDisplayDate(data.payment_date)}
              </p>
            </div>
          </div>

          {/* Member & Plan Details */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#262B3D] bg-[#161923] p-4 print:border-neutral-200 print:bg-neutral-50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Billed To
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#F8FAFC] print:text-black">
                {data.member_name}
              </p>
              <p className="text-xs text-[#94A3B8] print:text-neutral-600">
                {data.member_phone}
              </p>
            </div>

            <div className="rounded-xl border border-[#262B3D] bg-[#161923] p-4 print:border-neutral-200 print:bg-neutral-50">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Membership Plan
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#F8FAFC] print:text-black">
                {data.plan_name}
              </p>
              <p className="text-xs text-[#94A3B8] print:text-neutral-600">
                {formatDisplayDate(data.start_date)} →{" "}
                {formatDisplayDate(data.end_date)}
              </p>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="mt-6 overflow-hidden rounded-xl border border-[#262B3D] print:border-neutral-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#262B3D] bg-[#161923] text-xs uppercase text-[#94A3B8] print:bg-neutral-900 print:text-white">
                  <th className="px-4 py-3 text-left font-semibold">
                    Description
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262B3D] print:divide-neutral-200">
                <tr>
                  <td className="px-4 py-3 text-[#E0E7FF] print:text-neutral-700">
                    Total Membership Fee
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#F8FAFC] print:text-black">
                    {formatINR(data.total_fee)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#E0E7FF] print:text-neutral-700">
                    Previously Paid
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#F8FAFC] print:text-black">
                    {formatINR(data.previously_paid)}
                  </td>
                </tr>
                <tr className="bg-[#F97316]/15 print:bg-orange-50">
                  <td className="px-4 py-3 font-semibold text-[#F8FAFC] print:text-black">
                    Current Payment ({data.payment_method.toUpperCase()}
                    {data.transaction_ref
                      ? ` · Ref: ${data.transaction_ref}`
                      : ""}
                    )
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#F97316]">
                    {formatINR(data.current_payment)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-[#E0E7FF] print:text-neutral-700">
                    Total Amount Paid
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#F8FAFC] print:text-black">
                    {formatINR(data.total_paid)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#F8FAFC] print:text-black">
                    Outstanding Balance
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold tabular-nums ${
                      data.outstanding_balance > 0
                        ? "text-[#E11D48]"
                        : "text-[#10B981]"
                    }`}
                  >
                    {formatINR(data.outstanding_balance)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-[#262B3D] pt-4 text-xs text-[#94A3B8] sm:flex-row sm:items-center print:border-neutral-200 print:text-neutral-600">
            <div className="space-y-0.5">
              <p>
                Bill Generated By:{" "}
                <span className="font-semibold text-[#F8FAFC] print:text-black">
                  {creatorInfo.creatorName ?? "Legacy / Not recorded"}
                </span>
              </p>
              <p>
                Creator Role:{" "}
                <span className="font-semibold text-[#F8FAFC] print:text-black">
                  {creatorInfo.roleLabel}
                </span>
              </p>
            </div>
            <span>Thank you for training with {data.gym_name}!</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
