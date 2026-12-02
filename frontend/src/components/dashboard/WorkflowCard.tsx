"use client";

import React from "react";
import Link from "next/link";
import { LucideIcon, ArrowRight } from "lucide-react";

interface WorkflowCardProps {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  statusColor?: "blue" | "orange" | "purple" | "emerald" | "indigo" | "rose";
  count?: number;
  badge?: string;
  badgeVariant?: "critical" | "warning" | "success";
}

export default function WorkflowCard({
  href,
  title,
  description,
  icon: Icon,
  statusColor = "blue",
  count,
  badge,
  badgeVariant = "warning",
}: WorkflowCardProps) {
  const colorClasses = {
    blue: "bg-blue-600/10 border-blue-500/20 text-blue-400 group-hover:scale-105",
    orange: "bg-orange-600/10 border-orange-500/20 text-orange-400 group-hover:scale-105",
    purple: "bg-purple-600/10 border-purple-500/20 text-purple-400 group-hover:scale-105",
    emerald: "bg-emerald-600/10 border-emerald-500/20 text-emerald-400 group-hover:scale-105",
    indigo: "bg-indigo-600/10 border-indigo-500/20 text-indigo-400 group-hover:scale-105",
    rose: "bg-rose-600/10 border-rose-500/20 text-rose-400 group-hover:scale-105",
  };

  const badgeClasses = {
    critical: "bg-red-900/50 text-red-300 border-red-800",
    warning: "bg-amber-900/50 text-amber-300 border-amber-800",
    success: "bg-emerald-900/50 text-emerald-300 border-emerald-800",
  };

  return (
    <Link
      href={href}
      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 p-4 rounded-xl flex items-center justify-between transition group shadow-sm block"
    >
      <div className="flex items-center gap-3">
        <div className={`${colorClasses[statusColor]} p-2.5 rounded-lg`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-white block">
              {title}
            </span>
            {count !== undefined && (
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${badgeClasses[badgeVariant || "warning"]}`}>
                {count}
              </span>
            )}
          </div>
          <span className="text-xs text-slate-400 block">
            {description}
          </span>
        </div>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
    </Link>
  );
}