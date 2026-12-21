"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Printer,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
}: {
  billId: string;
  data: BillSnapshot;
}) {
  const [preparing, setPreparing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [preparedPdf, setPreparedPdf] = useState<{
    signedUrl: string;
    waMessage: string;
    pdfBlob: Blob | null;
    canNativeShare: boolean;
  } | null>(null);

  const detectedPhone = normalizeWhatsAppDisplay(data.member_phone);

  const baseSummary = [
    `*${data.gym_name} — Payment Receipt*`,
    `Bill No: *${data.bill_number}*`,
    `Date: ${formatDisplayDate(data.payment_date)}`,
    `Member: ${data.member_name} (${data.member_phone})`,
    `Plan: ${data.plan_name} (${formatDisplayDate(data.start_date)} to ${formatDisplayDate(data.end_date)})`,
    `Current Payment: *${formatINR(data.current_payment)}* (${data.payment_method.toUpperCase()}${data.transaction_ref ? ` - ${data.transaction_ref}` : ""})`,
    `Total Paid: ${formatINR(data.total_paid)} / ${formatINR(data.total_fee)}`,
    `Outstanding Balance: *${formatINR(data.outstanding_balance)}*`,
    `Collected by: ${data.collected_by}`,
    `Thank you for training with us!`,
  ];

  async function handleOpenSharePrompt() {
    setPreparing(true);
    try {
      const [shareRes, pdfRes] = await Promise.all([
        fetch(`/api/receipts/${billId}/share`, { method: "POST" }),
        fetch(`/api/receipts/${billId}`),
      ]);

      let signedUrl = "";
      if (shareRes.ok) {
        const shareJson = (await shareRes.json()) as { signedUrl?: string };
        signedUrl = shareJson.signedUrl ?? "";
      }

      const pdfBlob = pdfRes.ok ? await pdfRes.blob() : null;
      const waMessage = [
        ...baseSummary,
        ...(signedUrl
          ? ["", `Download PDF Receipt (30-day link): ${signedUrl}`]
          : []),
      ].join("\n");

      let canNativeShare = false;
      if (
        pdfBlob &&
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        typeof navigator.share === "function"
      ) {
        const testFile = new File([pdfBlob], `${data.bill_number}.pdf`, {
          type: "application/pdf",
        });
        canNativeShare = navigator.canShare({ files: [testFile] });
      }

      setPreparedPdf({
        signedUrl,
        waMessage,
        pdfBlob,
        canNativeShare,
      });
      setConfirmOpen(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to prepare PDF receipt."
      );
    } finally {
      setPreparing(false);
    }
  }

  function handleSendToDetectedWhatsApp() {
    if (!preparedPdf) return;
    window.open(
      buildWhatsAppUrl(data.member_phone, preparedPdf.waMessage),
      "_blank",
      "noopener,noreferrer"
    );
    toast.success(`Opening WhatsApp chat for ${detectedPhone} with PDF link.`);
    setConfirmOpen(false);
  }

  async function handleAttachPdfFile() {
    if (!preparedPdf?.pdfBlob) return;
    const pdfFile = new File([preparedPdf.pdfBlob], `${data.bill_number}.pdf`, {
      type: "application/pdf",
    });
    try {
      await navigator.share({
        files: [pdfFile],
        title: `${data.gym_name} Receipt ${data.bill_number}`,
        text: preparedPdf.waMessage,
      });
      toast.success("PDF receipt shared.");
      setConfirmOpen(false);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      toast.error("Could not open system share sheet. Use the WhatsApp chat button instead.");
    }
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
            onClick={handleOpenSharePrompt}
            disabled={preparing}
            className="h-10 w-full rounded-full border-[#10B981]/50 bg-[#10B981]/15 px-4 font-semibold text-[#34D399] hover:bg-[#10B981]/25 sm:w-auto"
          >
            {preparing ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle className="mr-1.5 h-4 w-4" />
            )}
            {preparing ? "Preparing PDF..." : "Share PDF via WhatsApp"}
          </Button>
        </div>
      </div>

      {/* Confirmation Prompt with Auto-Detected Member Phone */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#F8FAFC]">
              <MessageCircle className="h-5 w-5 text-[#10B981]" />
              Share PDF Receipt on WhatsApp
            </DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Detected member phone number automatically. Confirm to open their
              WhatsApp chat with the PDF receipt link.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 rounded-xl border border-[#262B3D] bg-[#161923] p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Member</span>
              <span className="font-semibold text-[#F8FAFC]">
                {data.member_name}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">WhatsApp Number</span>
              <span className="font-mono font-bold text-[#10B981]">
                {detectedPhone}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Receipt</span>
              <span className="font-mono font-semibold text-[#F97316]">
                {data.bill_number} · {formatINR(data.current_payment)}
              </span>
            </div>
            {preparedPdf?.signedUrl ? (
              <div className="border-t border-[#262B3D] pt-2 text-xs text-[#94A3B8]">
                30-day downloadable PDF link is ready and included in the
                message.
              </div>
            ) : null}
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              type="button"
              onClick={handleSendToDetectedWhatsApp}
              className="h-11 w-full rounded-full bg-[#10B981] font-semibold text-white hover:bg-[#059669]"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Send to {detectedPhone} on WhatsApp
            </Button>
            {preparedPdf?.canNativeShare ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleAttachPdfFile}
                className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] text-[#F8FAFC] hover:bg-[#1E2331]"
              >
                <Share2 className="mr-2 h-4 w-4" />
                Attach Raw PDF File via Share Sheet
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Card */}
      <Card className="border-[#E5E5E5] bg-white text-[#111111] shadow-sm print:border-0 print:shadow-none">
        <CardContent className="p-6 sm:p-10">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b-2 border-[#FF6B00] pb-6 sm:flex-row sm:items-start">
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
                <h1 className="text-xl font-extrabold tracking-tight text-[#111111]">
                  {data.gym_name}
                </h1>
                <p className="text-xs text-neutral-500">{data.gym_address}</p>
                {data.gym_phone ? (
                  <p className="text-xs text-neutral-500">
                    Ph: {data.gym_phone}
                    {data.gym_email ? ` · ${data.gym_email}` : ""}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FF6B00]">
                Payment Receipt
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[#111111]">
                {data.bill_number}
              </p>
              <p className="text-xs text-neutral-500">
                Date: {formatDisplayDate(data.payment_date)}
              </p>
            </div>
          </div>

          {/* Member & Plan Details */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5E5E5] bg-neutral-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Billed To
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#111111]">
                {data.member_name}
              </p>
              <p className="text-xs text-neutral-600">{data.member_phone}</p>
            </div>

            <div className="rounded-lg border border-[#E5E5E5] bg-neutral-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Membership Plan
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#111111]">
                {data.plan_name}
              </p>
              <p className="text-xs text-neutral-600">
                {formatDisplayDate(data.start_date)} →{" "}
                {formatDisplayDate(data.end_date)}
              </p>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="mt-6 overflow-hidden rounded-lg border border-[#E5E5E5]">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#111111] text-xs uppercase text-white">
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Description
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                <tr>
                  <td className="px-4 py-3 text-neutral-700">
                    Total Membership Fee
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatINR(data.total_fee)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-neutral-700">
                    Previously Paid
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatINR(data.previously_paid)}
                  </td>
                </tr>
                <tr className="bg-[#FFF3EB]">
                  <td className="px-4 py-3 font-semibold text-[#111111]">
                    Current Payment ({data.payment_method.toUpperCase()}
                    {data.transaction_ref
                      ? ` · Ref: ${data.transaction_ref}`
                      : ""}
                    )
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#FF6B00]">
                    {formatINR(data.current_payment)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-neutral-700">
                    Total Amount Paid
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatINR(data.total_paid)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#111111]">
                    Outstanding Balance
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold tabular-nums ${
                      data.outstanding_balance > 0
                        ? "text-[#DC2626]"
                        : "text-[#16A34A]"
                    }`}
                  >
                    {formatINR(data.outstanding_balance)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-[#E5E5E5] pt-4 text-xs text-neutral-500 sm:flex-row">
            <span>Collected By: {data.collected_by}</span>
            <span>Thank you for training with {data.gym_name}!</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
