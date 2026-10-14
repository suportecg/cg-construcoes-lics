"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  KeyRound,
  Users,
  UserCheck,
  Upload,
  Settings,
  ShieldCheck,
  Cpu,
  Building2,
  Box,
  Palette,
  BarChart3,
  PenTool,
  Database,
  Layers,
  Monitor,
  Shield,
  Briefcase,
  Globe,
  Pin,
  PinOff,
  LogOut,
  ArrowLeft,
  Menu,
  X,
  User,
  FolderKanban,
  SlidersHorizontal,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useTheme } from "@/components/ThemeProvider";
import {
  TriforceIcon,
  VicePalmIcon,
  WindowsAeroIcon,
  OcarinaIcon,
  RupeeIcon,
  NaviFairyIcon,
  MasterSwordIcon,
  ViceStarIcon,
  GtaViRomanIcon,
} from "@/components/ui/ThemeIcons";

export interface SoftwareNavItem {
  id: string;
  name: string;
  slug: string;
  icon_key?: string;
  color_key?: string;
  assignment_model: string;
}

export function getProductIcon(iconKey?: string, className = "h-4 w-4") {
  const key = (iconKey || "").toLowerCase();
  switch (key) {
    case "microsoft":
    case "microsoft-365":
      return <ShieldCheck className={className} />;
    case "palette":
    case "design":
    case "adobe":
      return <Palette className={className} />;
    case "barchart3":
    case "analytics":
    case "powerbi":
    case "power-bi":
      return <BarChart3 className={className} />;
    case "pentool":
    case "cad":
    case "autocad":
      return <PenTool className={className} />;
    case "box":
    case "3d":
    case "sketchup":
      return <Box className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "database":
      return <Database className={className} />;
    case "layers":
      return <Layers className={className} />;
    case "monitor":
      return <Monitor className={className} />;
    case "shield":
      return <Shield className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "globe":
      return <Globe className={className} />;
    default:
      return <Box className={className} />;
  }
}

export function getProductColorHex(colorKey?: string): string {
  switch (colorKey) {
    case "blue":
      return "#3b82f6";
    case "purple":
      return "#a855f7";
    case "red":
      return "#ef4444";
    case "orange":
      return "#f97316";
    case "yellow":
      return "#eab308";
    case "green":
      return "#10b981";
    case "cyan":
      return "#06b6d4";
    case "pink":
      return "#ec4899";
    default:
      return "#3b82f6";
  }
}

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const { colorScheme } = useTheme();

  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
  }

  const [userProfile, setUserProfile] = useState<{ id: string; name: string; role: string } | null>(
    null
  );
  const [softwares, setSoftwares] = useState<SoftwareNavItem[]>([]);
  const [canManageAdminUsers, setCanManageAdminUsers] = useState(false);

  const isExpanded = isPinned || isHovered;

  const isWorkspaceContext = pathname.startsWith("/software/");
  const currentSlug = isWorkspaceContext ? pathname.split("/")[2] : null;
  const currentSoftware = currentSlug
    ? softwares.find((s) => s.slug === currentSlug) || null
    : null;

  useEffect(() => {
    let isMounted = true;

    const fetchSidebarData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!isMounted) return;

      if (!user) {
        setUserProfile(null);
        return;
      }

      const [{ data: profile }, { data: allSoftwares }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, role")
          .eq("id", user.id)
          .single(),
        supabase
          .from("software_products")
          .select("id, name, slug, icon_key, color_key, assignment_model")
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
      ]);

      if (!isMounted) return;

      const fullName =
        profile?.full_name ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Usuário";
      const role = profile?.role || "ADMIN";
      const isSuperAdmin = role === "SUPER_ADMIN";

      setUserProfile({
        id: user.id,
        name: fullName,
        role: role,
      });
      setCanManageAdminUsers(isSuperAdmin);

      if (!allSoftwares) return;

      if (isSuperAdmin) {
        setSoftwares(allSoftwares as SoftwareNavItem[]);
        return;
      }

      const { data: perms } = await supabase
        .from("profile_permissions")
        .select("software_product_id")
        .eq("profile_id", user.id)
        .eq("permission_key", "VIEW_WORKSPACE");

      if (!isMounted || !perms) {
        setSoftwares([]);
        return;
      }

      const hasGlobalView = perms.some((p) => p.software_product_id === null);
      if (hasGlobalView) {
        setSoftwares(allSoftwares as SoftwareNavItem[]);
      } else {
        const allowedIds = new Set(
          perms
            .map((p) => p.software_product_id)
            .filter((id): id is string => id !== null)
        );
        setSoftwares(
          allSoftwares.filter((s) => allowedIds.has(s.id)) as SoftwareNavItem[]
        );
      }
    };

    fetchSidebarData();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchSidebarData();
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

  const getAssignmentsLabel = (model: string) => {
    switch (model) {
      case "MULTI_SLOT":
        return "Vagas & Slots";
      case "DEVICE_SERIAL":
        return "Seriais & Dispositivos";
      case "CORPORATE":
        return "Alocação Organizacional";
      default:
        return "Atribuições";
    }
  };

  const getAssignmentsIcon = (model: string) => {
    switch (model) {
      case "MULTI_SLOT":
        return <UserCheck className="h-4 w-4" />;
      case "DEVICE_SERIAL":
        return <Cpu className="h-4 w-4" />;
      case "CORPORATE":
        return <Building2 className="h-4 w-4" />;
      default:
        return <UserCheck className="h-4 w-4" />;
    }
  };

  if (pathname.startsWith("/login") || pathname.startsWith("/auth")) return null;

  return (
    <>
      {/* Gatilho Mobile Flutuante Superior */}
      <div className="md:hidden fixed top-3 left-3 z-50">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2.5 rounded-xl bg-[var(--card-bg)] border border-card-border text-white shadow-lg backdrop-blur-md hover:bg-white/10 transition-colors"
          aria-label="Abrir Menu de Navegação"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Backdrop Mobile */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed left-0 top-0 bottom-0 z-50 flex flex-col border-r border-card-border bg-[var(--card-bg)] backdrop-blur-xl transition-all duration-300 ease-in-out shadow-xl ${
          isExpanded ? "w-64" : "w-16"
        } ${
          mobileOpen ? "translate-x-0 w-64" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Topo da Sidebar: Logo Temático & Pin */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-card-border">
          <Link href="/" className="flex items-center gap-3 overflow-hidden group">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm group-hover:scale-105 transition-transform">
              {colorScheme === "zelda" ? (
                <TriforceIcon className="h-4 w-4 text-[#111812]" />
              ) : colorScheme === "gta6" ? (
                <GtaViRomanIcon className="h-4 w-4 text-white" />
              ) : colorScheme === "aero" ? (
                <WindowsAeroIcon className="h-4 w-4 text-white" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </div>
            <div
              className={`flex flex-col transition-opacity duration-200 ${
                isExpanded ? "opacity-100" : "opacity-0 w-0"
              }`}
            >
              <span className="text-sm font-bold tracking-tight text-white leading-tight">
                LicenceControl
              </span>
              <span className="text-[10px] text-gray-400 font-medium">
                {colorScheme === "zelda"
                  ? "Hyrule Edition"
                  : colorScheme === "gta6"
                  ? "Vice City Edition"
                  : colorScheme === "aero"
                  ? "Aero Glass Edition"
                  : "Gestão de Licenças"}
              </span>
            </div>
          </Link>

          {isExpanded && (
            <button
              type="button"
              onClick={() => setIsPinned(!isPinned)}
              title={isPinned ? "Desfixar barra lateral" : "Fixar barra lateral expandida"}
              className="hidden md:flex p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isPinned ? <PinOff className="h-4 w-4 text-brand-primary" /> : <Pin className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-gray-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Corpo da Navegação (Rolável) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-6 custom-scrollbar">
          {isWorkspaceContext && currentSoftware ? (
            <div className="space-y-4 animate-in fade-in duration-200">
              <Link
                href="/"
                className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 transition-all group"
                title="Voltar à Visão Executiva Geral"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/5 group-hover:bg-brand-primary/20 group-hover:text-brand-primary transition-colors">
                  <ArrowLeft className="h-3.5 w-3.5" />
                </div>
                {isExpanded && <span className="truncate">Voltar ao Painel Geral</span>}
              </Link>

              <div
                className={`p-2.5 rounded-xl border transition-all ${
                  isExpanded ? "bg-[var(--surface-subtle)] border-card-border" : "border-transparent text-center"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-white shrink-0 shadow-sm font-bold text-xs"
                    style={{
                      backgroundColor: getProductColorHex(currentSoftware.color_key),
                    }}
                  >
                    {getProductIcon(currentSoftware.icon_key, "h-4 w-4")}
                  </div>
                  {isExpanded && (
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-white truncate">
                        {currentSoftware.name}
                      </span>
                      <span className="text-[10px] text-gray-400 truncate">
                        Workspace Ativo
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                {isExpanded && (
                  <div className="px-2.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Módulos do Software
                  </div>
                )}

                <Link
                  href={`/software/${currentSoftware.slug}`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname === `/software/${currentSoftware.slug}`
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Resumo do Software"
                >
                  <LayoutDashboard className="h-4 w-4 shrink-0" />
                  {isExpanded && <span className="truncate">Visão Geral</span>}
                </Link>

                <Link
                  href={`/software/${currentSoftware.slug}/licenses`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith(`/software/${currentSoftware.slug}/licenses`)
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Licenças & Assinaturas"
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  {isExpanded && <span className="truncate">Licenças & Contas</span>}
                </Link>

                <Link
                  href={`/software/${currentSoftware.slug}/assignments`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith(`/software/${currentSoftware.slug}/assignments`)
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title={getAssignmentsLabel(currentSoftware.assignment_model)}
                >
                  <span className="shrink-0">
                    {getAssignmentsIcon(currentSoftware.assignment_model)}
                  </span>
                  {isExpanded && (
                    <span className="truncate">
                      {getAssignmentsLabel(currentSoftware.assignment_model)}
                    </span>
                  )}
                </Link>

                <Link
                  href={`/software/${currentSoftware.slug}/employees`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith(`/software/${currentSoftware.slug}/employees`)
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Colaboradores Vinculados"
                >
                  <Users className="h-4 w-4 shrink-0" />
                  {isExpanded && <span className="truncate">Colaboradores</span>}
                </Link>

                <Link
                  href={`/software/${currentSoftware.slug}/import`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith(`/software/${currentSoftware.slug}/import`)
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Importar Planilha"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  {isExpanded && <span className="truncate">Importar Planilha</span>}
                </Link>

                <Link
                  href={`/software/${currentSoftware.slug}/settings`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith(`/software/${currentSoftware.slug}/settings`)
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Configurações do Software"
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  {isExpanded && <span className="truncate">Configurações</span>}
                </Link>
              </div>

              {softwares.filter((s) => s.id !== currentSoftware.id).length > 0 && (
                <div className="border-t border-card-border pt-3">
                  {isExpanded && (
                    <div className="px-2.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                      Outros Softwares
                    </div>
                  )}
                  <div className="space-y-1">
                    {softwares
                      .filter((s) => s.id !== currentSoftware.id)
                      .map((soft) => (
                        <Link
                          key={soft.id}
                          href={`/software/${soft.slug}`}
                          className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-all"
                          title={soft.name}
                        >
                          <div
                            className="h-5 w-5 rounded-md flex items-center justify-center text-white text-[10px] shrink-0 font-bold"
                            style={{
                              backgroundColor: getProductColorHex(soft.color_key),
                            }}
                          >
                            {getProductIcon(soft.icon_key, "h-3 w-3")}
                          </div>
                          {isExpanded && <span className="truncate">{soft.name}</span>}
                        </Link>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Principal */}
              <div className="space-y-1">
                {isExpanded && (
                  <div className="px-2.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Principal
                  </div>
                )}
                <Link
                  href="/"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname === "/"
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Dashboard Executiva Geral"
                >
                  {colorScheme === "zelda" ? (
                    <TriforceIcon className="h-4 w-4 shrink-0" />
                  ) : colorScheme === "gta6" ? (
                    <VicePalmIcon className="h-4 w-4 shrink-0" />
                  ) : (
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                  )}
                  {isExpanded && <span className="truncate">Dashboard Geral</span>}
                </Link>

                <Link
                  href="/manage"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname === "/manage"
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Central de Gestão (Licenças, Colaboradores e Importação)"
                >
                  {colorScheme === "zelda" ? (
                    <OcarinaIcon className="h-4 w-4 shrink-0" />
                  ) : colorScheme === "gta6" ? (
                    <ViceStarIcon className="h-4 w-4 shrink-0" />
                  ) : (
                    <SlidersHorizontal className="h-4 w-4 shrink-0" />
                  )}
                  {isExpanded && <span className="truncate">Central de Gestão</span>}
                </Link>
              </div>

              {/* Lista Dinâmica de Softwares / Workspaces */}
              <div className="space-y-1">
                {isExpanded && (
                  <div className="px-2.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Softwares ({softwares.length})
                  </div>
                )}

                {softwares.length === 0 ? (
                  isExpanded && (
                    <div className="px-3 py-2 text-xs text-gray-500 italic">
                      Nenhum software ativo
                    </div>
                  )
                ) : (
                  softwares.map((soft) => {
                    const isActive = pathname.startsWith(`/software/${soft.slug}`);
                    const colorHex = getProductColorHex(soft.color_key);

                    return (
                      <Link
                        key={soft.id}
                        href={`/software/${soft.slug}`}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                          isActive
                            ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                            : "text-gray-300 hover:bg-white/5 hover:text-white"
                        }`}
                        title={`Acessar ${soft.name}`}
                      >
                        <div
                          className="h-6 w-6 rounded-lg flex items-center justify-center text-white shrink-0 shadow-sm"
                          style={{ backgroundColor: colorHex }}
                        >
                          {getProductIcon(soft.icon_key, "h-3.5 w-3.5")}
                        </div>
                        {isExpanded && (
                          <span className="truncate flex-1">{soft.name}</span>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>

              {/* Seção Administração Global */}
              <div className="space-y-1 border-t border-card-border pt-4">
                {isExpanded && (
                  <div className="px-2.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Configurações
                  </div>
                )}

                <Link
                  href="/manage/products"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    pathname.startsWith("/manage/products")
                      ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  title="Catálogo Geral de Softwares"
                >
                  {colorScheme === "zelda" ? (
                    <RupeeIcon className="h-4 w-4 shrink-0" />
                  ) : (
                    <FolderKanban className="h-4 w-4 shrink-0" />
                  )}
                  {isExpanded && <span className="truncate">Catálogo de Softwares</span>}
                </Link>

                {canManageAdminUsers && (
                  <Link
                    href="/manage/users"
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      pathname.startsWith("/manage/users")
                        ? "bg-brand-primary/15 text-brand-primary font-semibold border border-brand-primary/30"
                        : "text-gray-400 hover:text-white hover:bg-white/5"
                    }`}
                    title="Administradores e Permissões"
                  >
                    {colorScheme === "zelda" ? (
                      <MasterSwordIcon className="h-4 w-4 shrink-0" />
                    ) : colorScheme === "gta6" ? (
                      <ViceStarIcon className="h-4 w-4 shrink-0" />
                    ) : (
                      <Shield className="h-4 w-4 shrink-0" />
                    )}
                    {isExpanded && <span className="truncate">Administradores</span>}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé da Sidebar */}
        <div className="p-3 border-t border-card-border bg-[var(--surface-subtle)]">
          {userProfile ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-primary/15 text-brand-primary border border-brand-primary/30 font-bold text-xs">
                  {colorScheme === "zelda" ? (
                    <NaviFairyIcon className="h-4 w-4" />
                  ) : colorScheme === "gta6" ? (
                    <ViceStarIcon className="h-4 w-4" />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </div>
                {isExpanded && (
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {userProfile.name}
                    </span>
                    <span className="text-[10px] text-gray-400 truncate">
                      {userProfile.role === "SUPER_ADMIN" ? "Super Admin" : "Administrador"}
                    </span>
                  </div>
                )}
              </div>

              {isExpanded && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair do sistema"
                  className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center py-1">
              <div className="h-6 w-6 rounded-full bg-white/10 animate-pulse" />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
