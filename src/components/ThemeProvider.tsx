"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light";
export type ColorScheme = "default" | "yaru" | "aero" | "gta6" | "zelda";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  colorScheme: ColorScheme;
  toggleColorScheme: () => void;
  setColorScheme: (scheme: ColorScheme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  toggleTheme: () => {},
  setTheme: () => {},
  colorScheme: "yaru",
  toggleColorScheme: () => {},
  setColorScheme: () => {},
});

const STORAGE_KEY_THEME = "licencecontrol_theme";
const STORAGE_KEY_SCHEME = "licencecontrol_color_scheme";

const SCHEME_CYCLE: ColorScheme[] = ["yaru", "aero", "gta6", "zelda", "default"];

const THEME_PALETTES: Record<
  ColorScheme,
  Record<Theme, Record<string, string>>
> = {
  default: {
    dark: {
      "--background": "#0b0f17",
      "--foreground": "#f8fafc",
      "--surface": "#111827",
      "--surface-elevated": "#161f33",
      "--surface-subtle": "#0f172a",
      "--primary": "#4f46e5",
      "--primary-hover": "#4338ca",
      "--secondary": "#0891b2",
      "--accent": "#9333ea",
      "--success": "#10b981",
      "--danger": "#ef4444",
      "--warning": "#f59e0b",
      "--card-bg": "#111827",
      "--card-border": "#1e293b",
      "--text-muted": "#94a3b8",
      "--text-subtle": "#64748b",
    },
    light: {
      "--background": "#f8fafc",
      "--foreground": "#0f172a",
      "--surface": "#ffffff",
      "--surface-elevated": "#f1f5f9",
      "--surface-subtle": "#f8fafc",
      "--primary": "#4f46e5",
      "--primary-hover": "#4338ca",
      "--secondary": "#0284c7",
      "--accent": "#7e22ce",
      "--success": "#059669",
      "--danger": "#dc2626",
      "--warning": "#d97706",
      "--card-bg": "#ffffff",
      "--card-border": "#e2e8f0",
      "--text-muted": "#475569",
      "--text-subtle": "#64748b",
    },
  },
  yaru: {
    dark: {
      "--background": "#1d1d1d",
      "--foreground": "#f7f7f7",
      "--surface": "#282828",
      "--surface-elevated": "#343434",
      "--surface-subtle": "#222222",
      "--primary": "#e95420",
      "--primary-hover": "#d34615",
      "--secondary": "#77216f",
      "--accent": "#924d8b",
      "--success": "#0e8420",
      "--danger": "#c7162b",
      "--warning": "#f99b11",
      "--card-bg": "#282828",
      "--card-border": "#3d3d3d",
      "--text-muted": "#aea79f",
      "--text-subtle": "#8c867e",
    },
    light: {
      "--background": "#f7f7f7",
      "--foreground": "#111111",
      "--surface": "#ffffff",
      "--surface-elevated": "#eeeeee",
      "--surface-subtle": "#f4f4f4",
      "--primary": "#e95420",
      "--primary-hover": "#d34615",
      "--secondary": "#77216f",
      "--accent": "#5e2750",
      "--success": "#0e8420",
      "--danger": "#c7162b",
      "--warning": "#f99b11",
      "--card-bg": "#ffffff",
      "--card-border": "#dcdcdc",
      "--text-muted": "#5d5d5d",
      "--text-subtle": "#767676",
    },
  },
  aero: {
    dark: {
      "--background": "#071d36",
      "--foreground": "#f0f9ff",
      "--surface": "rgba(12, 38, 70, 0.78)",
      "--surface-elevated": "rgba(18, 52, 92, 0.84)",
      "--surface-subtle": "rgba(10, 32, 60, 0.76)",
      "--primary": "#00a2ff",
      "--primary-hover": "#0080d6",
      "--secondary": "#00e1ff",
      "--accent": "#38bdf8",
      "--success": "#22c55e",
      "--danger": "#fb7185",
      "--warning": "#fbbf24",
      "--card-bg": "rgba(12, 38, 70, 0.76)",
      "--card-border": "rgba(145, 215, 255, 0.32)",
      "--text-muted": "#bae6fd",
      "--text-subtle": "#7dd3fc",
    },
    light: {
      "--background": "#d6ecff",
      "--foreground": "#06213e",
      "--surface": "rgba(255, 255, 255, 0.82)",
      "--surface-elevated": "rgba(255, 255, 255, 0.90)",
      "--surface-subtle": "rgba(240, 249, 255, 0.84)",
      "--primary": "#0078d7",
      "--primary-hover": "#005a9e",
      "--secondary": "#00a2ed",
      "--accent": "#0284c7",
      "--success": "#15803d",
      "--danger": "#dc2626",
      "--warning": "#d97706",
      "--card-bg": "rgba(255, 255, 255, 0.80)",
      "--card-border": "rgba(255, 255, 255, 0.92)",
      "--text-muted": "#1e3a5f",
      "--text-subtle": "#3b5980",
    },
  },
  gta6: {
    dark: {
      "--background": "#160824",
      "--foreground": "#fff0f8",
      "--surface": "rgba(36, 14, 56, 0.86)",
      "--surface-elevated": "rgba(52, 20, 78, 0.90)",
      "--surface-subtle": "rgba(28, 10, 44, 0.84)",
      "--primary": "#ff2a85",
      "--primary-hover": "#e01b6f",
      "--secondary": "#00f0ff",
      "--accent": "#ff8a00",
      "--success": "#00e676",
      "--danger": "#ff1744",
      "--warning": "#ffab00",
      "--card-bg": "rgba(34, 12, 54, 0.85)",
      "--card-border": "rgba(255, 42, 133, 0.36)",
      "--text-muted": "#f4b8d8",
      "--text-subtle": "#c882aa",
    },
    light: {
      "--background": "#fff4f9",
      "--foreground": "#280938",
      "--surface": "#ffffff",
      "--surface-elevated": "#ffe8f3",
      "--surface-subtle": "#fff0f7",
      "--primary": "#ec1c79",
      "--primary-hover": "#c91263",
      "--secondary": "#00b4d8",
      "--accent": "#ff7300",
      "--success": "#059669",
      "--danger": "#e11d48",
      "--warning": "#ea580c",
      "--card-bg": "#ffffff",
      "--card-border": "#fbcfe8",
      "--text-muted": "#6b215c",
      "--text-subtle": "#9d4487",
    },
  },
  zelda: {
    dark: {
      "--background": "#0c1a12",
      "--foreground": "#f7f3e3",
      "--surface": "rgba(20, 38, 27, 0.88)",
      "--surface-elevated": "rgba(28, 52, 37, 0.92)",
      "--surface-subtle": "rgba(15, 30, 21, 0.86)",
      "--primary": "#d4af37",
      "--primary-hover": "#b89423",
      "--secondary": "#2e7bcf",
      "--accent": "#3cb371",
      "--success": "#2e8b57",
      "--danger": "#c83232",
      "--warning": "#e6a817",
      "--card-bg": "rgba(19, 36, 25, 0.88)",
      "--card-border": "rgba(212, 175, 55, 0.38)",
      "--text-muted": "#d5cab0",
      "--text-subtle": "#9e947a",
    },
    light: {
      "--background": "#f6f0dc",
      "--foreground": "#1d2a1e",
      "--surface": "#fcf9ef",
      "--surface-elevated": "#efe6c8",
      "--surface-subtle": "#f5eed6",
      "--primary": "#b8860b",
      "--primary-hover": "#996f06",
      "--secondary": "#1e5aa8",
      "--accent": "#2d6a4f",
      "--success": "#2d6a4f",
      "--danger": "#b91c1c",
      "--warning": "#c27803",
      "--card-bg": "#fcf9ef",
      "--card-border": "#d9c38c",
      "--text-muted": "#4a5546",
      "--text-subtle": "#6e7768",
    },
  },
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [colorScheme, setColorSchemeState] = useState<ColorScheme>("yaru");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem(STORAGE_KEY_THEME) as Theme | null;
        if (savedTheme === "light" || savedTheme === "dark") {
          setThemeState(savedTheme);
        }
        const savedScheme = localStorage.getItem(STORAGE_KEY_SCHEME) as ColorScheme | null;
        if (
          savedScheme === "default" ||
          savedScheme === "yaru" ||
          savedScheme === "aero" ||
          savedScheme === "gta6" ||
          savedScheme === "zelda"
        ) {
          setColorSchemeState(savedScheme);
        }
      } catch {
        // ignore
      }
      setMounted(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-scheme", colorScheme);

    root.classList.remove(
      "light",
      "dark",
      "scheme-default",
      "scheme-yaru",
      "scheme-aero",
      "scheme-gta6",
      "scheme-zelda"
    );
    root.classList.add(theme, `scheme-${colorScheme}`);

    const vars = THEME_PALETTES[colorScheme][theme];
    for (const [key, val] of Object.entries(vars)) {
      root.style.setProperty(key, val);
    }

    if (mounted) {
      try {
        localStorage.setItem(STORAGE_KEY_THEME, theme);
        localStorage.setItem(STORAGE_KEY_SCHEME, colorScheme);
      } catch {
        // ignore
      }
    }
  }, [theme, colorScheme, mounted]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const toggleColorScheme = () => {
    setColorSchemeState((prev) => {
      const idx = SCHEME_CYCLE.indexOf(prev);
      return SCHEME_CYCLE[(idx + 1) % SCHEME_CYCLE.length];
    });
  };

  const setColorScheme = (newScheme: ColorScheme) => {
    setColorSchemeState(newScheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        colorScheme,
        toggleColorScheme,
        setColorScheme,
      }}
    >
      <div
        data-theme={theme}
        data-scheme={colorScheme}
        className={`theme-root scheme-${colorScheme} mode-${theme} min-h-full w-full flex`}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
