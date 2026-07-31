"use client";

import React from "react";

export interface LoadingSkeletonProps {
  type?: "card" | "table" | "list" | "kpi";
  count?: number;
  className?: string;
}

export function LoadingSkeleton({
  type = "card",
  count = 3,
  className = "",
}: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (type === "kpi") {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>
        {items.map((i) => (
          <div
            key={i}
            className="p-5 rounded-2xl bg-[#0c1220]/60 border border-card-border/60 animate-pulse flex flex-col justify-between h-28"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 bg-white/10 rounded-md" />
              <div className="h-8 w-8 bg-white/10 rounded-xl" />
            </div>
            <div className="h-8 w-16 bg-white/10 rounded-lg mt-3" />
          </div>
        ))}
      </div>
    );
  }

  if (type === "table") {
    return (
      <div className={`w-full rounded-2xl bg-[#0c1220]/60 border border-card-border/60 overflow-hidden animate-pulse ${className}`}>
        <div className="h-12 bg-white/5 border-b border-card-border/60 flex items-center px-6">
          <div className="h-4 w-1/4 bg-white/10 rounded-md" />
        </div>
        <div className="divide-y divide-card-border/40">
          {items.map((i) => (
            <div key={i} className="h-14 flex items-center justify-between px-6">
              <div className="h-4 w-1/3 bg-white/10 rounded-md" />
              <div className="h-4 w-1/4 bg-white/10 rounded-md" />
              <div className="h-6 w-16 bg-white/10 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === "list") {
    return (
      <div className={`space-y-3 ${className}`}>
        {items.map((i) => (
          <div
            key={i}
            className="p-4 rounded-xl bg-[#0c1220]/60 border border-card-border/60 animate-pulse flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10" />
              <div className="space-y-1.5">
                <div className="h-4 w-32 bg-white/10 rounded-md" />
                <div className="h-3 w-48 bg-white/5 rounded-md" />
              </div>
            </div>
            <div className="h-8 w-20 bg-white/10 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  // default: card
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
      {items.map((i) => (
        <div
          key={i}
          className="p-6 rounded-2xl bg-[#0c1220]/60 border border-card-border/60 animate-pulse flex flex-col space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-white/10" />
            <div className="space-y-1.5 flex-1">
              <div className="h-5 w-3/4 bg-white/10 rounded-md" />
              <div className="h-3 w-1/2 bg-white/5 rounded-md" />
            </div>
          </div>
          <div className="h-16 bg-white/5 rounded-xl w-full" />
          <div className="flex items-center justify-between pt-2">
            <div className="h-4 w-20 bg-white/10 rounded-md" />
            <div className="h-8 w-24 bg-white/10 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
