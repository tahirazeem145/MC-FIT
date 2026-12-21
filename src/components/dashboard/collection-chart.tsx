"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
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
    <Card className="h-full border-[#262B3D] bg-[#11131C]/95">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <div>
          <CardTitle className="text-lg font-bold text-[#F8FAFC]">
            Monthly Collection Trend
          </CardTitle>
          <p className="text-xs text-[#94A3B8]">
            Cash vs UPI / GPay collections
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full border border-[#262B3D] bg-[#161923] p-1">
          {([3, 6, 12] as RangeOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setMonths(opt)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                months === opt
                  ? "bg-[#F97316] text-white shadow-[0_4px_12px_rgba(249,115,22,0.35)]"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              )}
            >
              {opt}M
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={sliced}
              margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="upiEmberGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F97316" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="cashVioletGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#262B3D"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#94A3B8" }}
                axisLine={{ stroke: "#262B3D" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "#94A3B8" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
              />
              <Tooltip
                formatter={(value) => formatINR(Number(value ?? 0))}
                contentStyle={{
                  backgroundColor: "#08090E",
                  color: "#F8FAFC",
                  borderRadius: "12px",
                  border: "1px solid #262B3D",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#94A3B8" }} />
              <Area
                type="monotone"
                dataKey="upi"
                name="UPI / GPay"
                stroke="#F97316"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#upiEmberGradient)"
              />
              <Area
                type="monotone"
                dataKey="cash"
                name="Cash"
                stroke="#8B5CF6"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#cashVioletGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
