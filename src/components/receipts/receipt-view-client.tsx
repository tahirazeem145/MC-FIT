"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Download,
  MessageCircle,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { BillSnapshot } from "@/types/bill";
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
} from "@/lib/utils/format";

export function ReceiptViewClient({
  billId,
  data,
}: {
  billId: string;
  data: BillSnapshot;
}) {
  const waMessage = [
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
  ].join("\n");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Action Bar (hidden when printing) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between print:hidden">
        <Link href="/payments">
          <Button variant="outline" className="h-11 w-full sm:h-9 sm:w-auto">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Payments
          </Button>
        </Link>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <a href={`/api/receipts/${billId}`}>
            <Button className="h-11 w-full bg-[#FF6B00] text-white hover:bg-[#e05e00] sm:h-9 sm:w-auto">
              <Download className="mr-1.5 h-4 w-4" />
              Download PDF
            </Button>
          </a>
          <Button
            variant="outline"
            onClick={() => window.print()}
            className="h-11 w-full sm:h-9 sm:w-auto"
          >
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
          <a
            href={buildWhatsAppUrl(data.member_phone, waMessage)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              variant="outline"
              className="h-11 w-full border-[#16A34A] text-[#16A34A] hover:bg-emerald-50 sm:h-9 sm:w-auto"
            >
              <MessageCircle className="mr-1.5 h-4 w-4" />
              Share via WhatsApp
            </Button>
          </a>
        </div>
      </div>

      {/* Printable Receipt Card */}
      <Card className="border-[#E5E5E5] bg-white shadow-sm print:border-0 print:shadow-none">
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
