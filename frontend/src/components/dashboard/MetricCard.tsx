"use client";

import React from "react";
import { LucideIcon } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  status?: "critical" | "high" | "moderate" | "low" | "verified" | "pending" | "rejected" | "resolved" | "info";
  description?: string;
  animation?: boolean;
}

const statusStyles = {
  critical: "text-red-400 bg-red-900/20 border-red-800",
  high: "text-orange-400 bg-orange-900/20 border-orange-800",
  moderate: "text-amber-400 bg-amber-900/20 border-amber-800",
  low: "text-emerald-400 bg-emerald-900/20 border-emerald-800",
  verified: "text-emerald-400 bg-emerald-900/20 border-emerald-800",
  pending: "text-amber-400 bg-amber-900/20 border-amber-800",
  rejected: "text-rose-400 bg-rose-900/20 border-rose-800",
  resolved: "text-emerald-400 bg-emerald-900/20 border-emerald-800",
  info: "text-blue-400 bg-blue-900/20 border-blue-800",
};

export default function MetricCard({
  title,
  value,
  icon: Icon,
  status = "info",
  description,
  animation = false,
}: MetricCardProps) {
  const statsClass = statusStyles[status];
  const animationClass = animation ? "animate-pulse-slow" : "";

  return (
    <div className={`bg-slate-900 border rounded-xl p-4 space-y-1 shadow-sm hover:shadow-md transition-shadow ${statsClass} ${animationClass}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider">{title}</span>
        <Icon className="w-4 h-4" />
      </div>
      <span className="text-2xl font-black text-white block">
        {typeof value === "number" ? (
          <span className="tabular-nums">{value.toLocaleString()}</span>
        ) : (
          value
        )}
      </span>
      {description && (
        <span className="text-[10px] text-slate-400 block leading-tight">
          {description}
        </span>
      )}
    </div>
  );
}