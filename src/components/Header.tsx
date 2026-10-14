"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  User,
  LogOut,
  Sun,
  Moon,
  ChevronRight,
  SlidersHorizontal,
  Palette,
  Check,
  ChevronDown,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useTheme, ColorScheme } from "@/components/ThemeProvider";
import {
  TriforceIcon,
  VicePalmIcon,
  WindowsAeroIcon,
  NaviFairyIcon,
  ViceStarIcon,
} from "@/components/ui/ThemeIcons";

const COLOR_SCHEMES: {
  key: ColorScheme;
  label: string;
  description: string;
  previewColor: string;
}[] = [
  {
    key: "yaru",
    label: "Ubuntu Yaru",
    description: "Laranja & Aubergine oficial Canonical",
    previewColor: "#e95420",
  },
  {
    key: "aero",
    label: "Windows 7 Aero",
    description: "Vidro translúcido e aurora azul",
    previewColor: "#0095ff",
  },
  {
    key: "gta6",
    label: "GTA VI (Vice City)",
    description: "Pôr do sol neon, magenta, laranja e ciano",
    previewColor: "#ff2a85",
  },
  {
    key: "zelda",
    label: "Zelda: Ocarina of Time",
    description: "Ouro Triforce, Floresta Kokiri e Azul Ocarina",
    previewColor: "#d4af37",
  },
  {
    key: "default",
    label: "Clássico Corporativo",
    description: "Índigo & Ardósia sóbrio empresarial",
    previewColor: "#4f46e5",
  },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const { theme, toggleTheme, colorScheme, setColorScheme } = useTheme();

  const [profile, setProfile] = useState<{ full_name: string; role: string } | null>(null);
  const [schemeMenuOpen, setSchemeMenuOpen] = useState(false);
  const schemeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        schemeMenuRef.current &&
        !schemeMenuRef.current.contains(e.target as Node)
      ) {
        setSchemeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!isMounted) return;

      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .single();
        if (!isMounted) return;

        const fullName =
          data?.full_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Usuário";
        const role = data?.role || user.user_metadata?.role || "ADMIN";

        setProfile({
          full_name: fullName,
          role: role,
        });
      } else {
        setProfile({ full_name: "Deslogado", role: "" });
      }
    };

    fetchUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchUser();
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  // Breadcrumbs contextuais baseados na rota atual
  const breadcrumbs = useMemo(() => {
    if (pathname === "/") {
      return [{ label: "Visão Executiva Geral", href: "/" }];
    }
    if (pathname === "/manage") {
      return [
        { label: "Visão Geral", href: "/" },
        { label: "Central de Gestão", href: "/manage" },
      ];
    }
    if (pathname.startsWith("/manage/products")) {
      return [
        { label: "Visão Geral", href: "/" },
        { label: "Catálogo de Softwares", href: "/manage/products" },
      ];
    }
    if (pathname.startsWith("/manage/users")) {
      return [
        { label: "Visão Geral", href: "/" },
        { label: "Administradores & Permissões", href: "/manage/users" },
      ];
    }
    if (pathname.startsWith("/software/")) {
      const parts = pathname.split("/").filter(Boolean);
      const slug = parts[1] || "";
      const subpage = parts[2];
      const formattedSlug = slug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

      const items = [
        { label: "Workspaces", href: "/" },
        { label: formattedSlug, href: `/software/${slug}` },
      ];

      if (subpage === "licenses") items.push({ label: "Licenças", href: pathname });
      else if (subpage === "employees") items.push({ label: "Colaboradores", href: pathname });
      else if (subpage === "assignments") items.push({ label: "Atribuições & Vagas", href: pathname });
      else if (subpage === "import") items.push({ label: "Importação", href: pathname });
      else if (subpage === "settings") items.push({ label: "Configurações", href: pathname });

      return items;
    }
    return [{ label: "Painel", href: "/" }];
  }, [pathname]);

  if (pathname.startsWith("/login") || pathname.startsWith("/auth")) return null;

  const currentSchemeObj =
    COLOR_SCHEMES.find((s) => s.key === colorScheme) || COLOR_SCHEMES[0];

  const getSchemeIcon = (key: ColorScheme = colorScheme) => {
    if (key === "aero") return <WindowsAeroIcon className="h-3.5 w-3.5 text-brand-primary" />;
    if (key === "gta6") return <VicePalmIcon className="h-4 w-4 text-brand-primary" />;
    if (key === "zelda") return <TriforceIcon className="h-3.5 w-3.5 text-brand-primary" />;
    return <Palette className="h-3.5 w-3.5 text-brand-primary" />;
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-card-border bg-[var(--card-bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Esquerda: Breadcrumbs contextuais */}
        <div className="flex items-center gap-2 pl-11 md:pl-0 min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm truncate">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.href + idx}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-gray-500 shrink-0" />}
                  {isLast ? (
                    <span className="font-bold text-white truncate">{crumb.label}</span>
                  ) : (
                    <Link
                      href={crumb.href}
                      className="text-gray-400 hover:text-white font-medium transition-colors truncate"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Direita: Seletor de Temas, Central de Gestão, Claro/Escuro e Perfil */}
        <div className="flex items-center gap-2.5">
          {/* Menu Seletor de Tema à esquerda do botão Central de Gestão */}
          <div className="relative" ref={schemeMenuRef}>
            <button
              type="button"
              onClick={() => setSchemeMenuOpen(!schemeMenuOpen)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-card-border bg-[var(--surface-subtle)] hover:border-brand-primary/50 text-xs font-semibold text-gray-200 hover:text-white transition-all cursor-pointer"
              title="Escolher Estilo Visual (Yaru, Windows 7 Aero, GTA VI, Zelda OoT ou Clássico)"
            >
              {getSchemeIcon()}
              <span className="hidden md:inline">{currentSchemeObj.label}</span>
              <ChevronDown
                className={`h-3 w-3 text-gray-400 transition-transform ${
                  schemeMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {schemeMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-card-border bg-[var(--card-bg)] backdrop-blur-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 border-b border-card-border mb-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Estilo Visual do Sistema (5 Temas)
                  </p>
                </div>

                {COLOR_SCHEMES.map((item) => {
                  const isSelected = colorScheme === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setColorScheme(item.key);
                        setSchemeMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl text-left transition-all cursor-pointer mb-0.5 ${
                        isSelected
                          ? "bg-brand-primary/15 border border-brand-primary/40"
                          : "hover:bg-white/10 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-6 w-6 rounded-lg shrink-0 flex items-center justify-center border border-white/20 shadow-sm text-white"
                          style={{ backgroundColor: item.previewColor }}
                        >
                          {item.key === "zelda" ? (
                            <TriforceIcon className="h-3.5 w-3.5 text-[#111812]" />
                          ) : item.key === "gta6" ? (
                            <VicePalmIcon className="h-3.5 w-3.5 text-white" />
                          ) : item.key === "aero" ? (
                            <WindowsAeroIcon className="h-3.5 w-3.5 text-white" />
                          ) : (
                            <Palette className="h-3.5 w-3.5 text-white" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {item.label}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 text-brand-primary shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {pathname !== "/manage" && (
            <Link
              href="/manage"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-card-border bg-[var(--surface-subtle)] hover:border-brand-primary/50 text-xs font-semibold text-gray-200 hover:text-white transition-all"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-primary" />
              <span>Central de Gestão</span>
            </Link>
          )}

          {/* Alternador de Tema Claro / Escuro */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-card-border bg-[var(--surface-subtle)] text-gray-300 hover:text-white hover:border-brand-primary/40 transition-all cursor-pointer"
            title={theme === "dark" ? "Mudar para Tema Claro" : "Mudar para Tema Escuro"}
            aria-label="Alternar tema visual"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-brand-primary" />
            )}
          </button>

          {/* Perfil & Logout */}
          <div className="flex items-center gap-2.5 pl-2.5 pr-2 py-1.5 rounded-xl border border-card-border bg-[var(--surface-subtle)]">
            <div
              className={`h-7 w-7 rounded-lg flex items-center justify-center border font-bold text-xs ${
                profile?.role === "SUPER_ADMIN"
                  ? "bg-amber-500/15 border-amber-500/30 text-amber-500"
                  : "bg-brand-primary/15 border-brand-primary/30 text-brand-primary"
              }`}
            >
              {colorScheme === "zelda" ? (
                <NaviFairyIcon className="h-4 w-4 text-brand-primary" />
              ) : colorScheme === "gta6" ? (
                <ViceStarIcon className="h-3.5 w-3.5 text-brand-primary" />
              ) : profile?.role === "SUPER_ADMIN" ? (
                "★"
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="hidden sm:flex flex-col leading-tight">
              <span className="text-xs font-semibold text-gray-200 truncate max-w-[130px]">
                {profile?.full_name || "Carregando..."}
              </span>
              <span className="text-[10px] font-medium text-gray-400">
                {profile?.role === "SUPER_ADMIN" ? "Super Admin" : "Administrador"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
              title="Sair da conta"
              aria-label="Sair da aplicação"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
