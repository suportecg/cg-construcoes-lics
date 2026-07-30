"use client";

import React from "react";
import { Box, Shield, Layers, Key } from "lucide-react";
import { PRODUCT_COLOR_OPTIONS } from "@/types/licensing";

export interface ProductBadgeProps {
  name: string;
  colorKey?: string;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

export function ProductBadge({
  name,
  colorKey = "blue",
  size = "md",
  showIcon = true,
  className = "",
}: ProductBadgeProps) {
  const colorOption =
    PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px] gap-1",
    md: "px-2.5 py-1 text-xs gap-1.5",
    lg: "px-3 py-1.5 text-sm gap-2",
  };

  const iconSizes = {
    sm: "h-3 w-3",
    md: "h-3.5 w-3.5",
    lg: "h-4 w-4",
  };

  return (
    <span
      className={`inline-flex items-center rounded-lg font-extrabold uppercase tracking-wider border transition-colors ${colorOption.bg} ${colorOption.text} ${colorOption.border} ${sizeClasses[size]} ${className}`}
    >
      {showIcon && <Box className={iconSizes[size]} />}
      <span className="truncate">{name}</span>
    </span>
  );
}
