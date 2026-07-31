"use client";

import React from "react";
import {
  Palette,
  BarChart3,
  PenTool,
  Box,
  Cpu,
  Database,
  Layers,
  Monitor,
  Shield,
  Briefcase,
  Globe,
  AppWindow,
} from "lucide-react";

export function getProductIconComponent(key?: string | null) {
  switch (key?.toLowerCase()) {
    case "microsoft":
      return AppWindow;
    case "palette":
      return Palette;
    case "barchart3":
      return BarChart3;
    case "pentool":
      return PenTool;
    case "box":
      return Box;
    case "cpu":
      return Cpu;
    case "database":
      return Database;
    case "layers":
      return Layers;
    case "monitor":
      return Monitor;
    case "shield":
      return Shield;
    case "briefcase":
      return Briefcase;
    case "globe":
    default:
      return Globe;
  }
}

export function getProductColorStyles(colorKey?: string | null) {
  switch (colorKey?.toLowerCase()) {
    case "purple":
      return {
        bg: "bg-purple-500/20",
        border: "border-purple-500/30",
        text: "text-purple-400",
        badgeBg: "bg-purple-500/10",
        badgeBorder: "border-purple-500/20",
        glow: "shadow-purple-500/20",
      };
    case "red":
      return {
        bg: "bg-red-500/20",
        border: "border-red-500/30",
        text: "text-red-400",
        badgeBg: "bg-red-500/10",
        badgeBorder: "border-red-500/20",
        glow: "shadow-red-500/20",
      };
    case "orange":
      return {
        bg: "bg-orange-500/20",
        border: "border-orange-500/30",
        text: "text-orange-400",
        badgeBg: "bg-orange-500/10",
        badgeBorder: "border-orange-500/20",
        glow: "shadow-orange-500/20",
      };
    case "yellow":
      return {
        bg: "bg-yellow-500/20",
        border: "border-yellow-500/30",
        text: "text-yellow-400",
        badgeBg: "bg-yellow-500/10",
        badgeBorder: "border-yellow-500/20",
        glow: "shadow-yellow-500/20",
      };
    case "green":
      return {
        bg: "bg-emerald-500/20",
        border: "border-emerald-500/30",
        text: "text-emerald-400",
        badgeBg: "bg-emerald-500/10",
        badgeBorder: "border-emerald-500/20",
        glow: "shadow-emerald-500/20",
      };
    case "cyan":
      return {
        bg: "bg-cyan-500/20",
        border: "border-cyan-500/30",
        text: "text-cyan-400",
        badgeBg: "bg-cyan-500/10",
        badgeBorder: "border-cyan-500/20",
        glow: "shadow-cyan-500/20",
      };
    case "pink":
      return {
        bg: "bg-pink-500/20",
        border: "border-pink-500/30",
        text: "text-pink-400",
        badgeBg: "bg-pink-500/10",
        badgeBorder: "border-pink-500/20",
        glow: "shadow-pink-500/20",
      };
    case "blue":
    default:
      return {
        bg: "bg-blue-500/20",
        border: "border-blue-500/30",
        text: "text-blue-400",
        badgeBg: "bg-blue-500/10",
        badgeBorder: "border-blue-500/20",
        glow: "shadow-blue-500/20",
      };
  }
}

interface ProductIconBadgeProps {
  iconKey?: string | null;
  colorKey?: string | null;
  size?: "sm" | "md" | "lg";
}

export function ProductIconBadge({
  iconKey,
  colorKey,
  size = "md",
}: ProductIconBadgeProps) {
  const iconComp = getProductIconComponent(iconKey);
  const color = getProductColorStyles(colorKey);

  const sizeClasses = {
    sm: "h-8 w-8 rounded-lg",
    md: "h-11 w-11 rounded-xl",
    lg: "h-14 w-14 rounded-2xl",
  }[size];

  const iconSizeClasses = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-7 w-7",
  }[size];

  return (
    <div
      className={`flex items-center justify-center border ${color.bg} ${color.border} ${color.text} ${sizeClasses} shadow-lg transition-transform`}
    >
      {React.createElement(iconComp, { className: iconSizeClasses })}
    </div>
  );
}
