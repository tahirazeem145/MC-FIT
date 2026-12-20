"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthlyCollectionPoint } from "@/lib/dashboard/queries";
import { formatINR } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

type RangeOption = 3 | 6 | 12;

export function CollectionChart({
  data,
}: {
  data: MonthlyCollectionPoint[];
}) {
  const [months, setMonths] = useState<RangeOption>(6);
  const sliced = data.slice(-months);

  return (
    <Card className="border-[#E5E5E5] bg-white">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <div>
          <CardTitle className="text-base font-bold text-[#111111]">
            Monthly Collection Trend
          </CardTitle>
          <p className="text-xs text-neutral-500">
            Cash vs UPI / GPay collections
          </p>
        </div>

        <div className="flex items-center rounded-lg bg-neutral-100 p-1">
          {([3, 6, 12] as RangeOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setMonths(opt)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-semibold transition",
                months === opt
                  ? "bg-[#FF6B00] text-white shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900"
              )}
            >
              {opt}M
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sliced}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#666666" }}
                axisLine={{ stroke: "#E5E5E5" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "#666666" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
              />
              <Tooltip
                formatter={(value) => formatINR(Number(value ?? 0))}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #E5E5E5",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                dataKey="cash"
                name="Cash"
                stackId="a"
                fill="#111111"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="upi"
                name="UPI / GPay"
                stackId="a"
                fill="#FF6B00"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
