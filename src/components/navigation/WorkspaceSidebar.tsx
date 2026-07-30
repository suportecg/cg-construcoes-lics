"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  KeyRound,
  Users,
  UserCheck,
  Upload,
  Settings,
  ChevronDown,
  Box,
  ShieldCheck,
  Cpu,
  Building2
} from "lucide-react";

export interface SoftwareWorkspaceInfo {
  id: string;
  name: string;
  slug: string;
  assignment_model: string;
  color?: string;
  icon_name?: string;
}

export interface WorkspaceSidebarProps {
  currentSoftware: SoftwareWorkspaceInfo;
  authorizedSoftwares: SoftwareWorkspaceInfo[];
  canManageSettings: boolean;
}

export function WorkspaceSidebar({
  currentSoftware,
  authorizedSoftwares,
  canManageSettings
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const baseUrl = `/software/${currentSoftware.slug}`;

  // Adaptar o nome do módulo de Atribuições com base no assignment_model
  const getAssignmentsLabel = (model: string) => {
    switch (model) {
      case "MULTI_SLOT":
        return "Vagas & Slots";
      case "DEVICE_SERIAL":
        return "Seriais & Dispositivos";
      case "CORPORATE":
        return "Alocação Organizacional";
      case "INDIVIDUAL":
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
      case "INDIVIDUAL":
      default:
        return <UserCheck className="h-4 w-4" />;
    }
  };

  const navItems = [
    {
      name: "Dashboard",
      href: baseUrl,
      icon: <LayoutDashboard className="h-4 w-4" />,
      exact: true
    },
    {
      name: "Licenças",
      href: `${baseUrl}/licenses`,
      icon: <KeyRound className="h-4 w-4" />,
      exact: false
    },
    {
      name: "Colaboradores",
      href: `${baseUrl}/employees`,
      icon: <Users className="h-4 w-4" />,
      exact: false
    },
    {
      name: getAssignmentsLabel(currentSoftware.assignment_model),
      href: `${baseUrl}/assignments`,
      icon: getAssignmentsIcon(currentSoftware.assignment_model),
      exact: false
    },
    {
      name: "Importar",
      href: `${baseUrl}/import`,
      icon: <Upload className="h-4 w-4" />,
      exact: false
    }
  ];

  if (canManageSettings) {
    navItems.push({
      name: "Configurações",
      href: `${baseUrl}/settings`,
      icon: <Settings className="h-4 w-4" />,
      exact: false
    });
  }

  const handleSwitchSoftware = (slug: string) => {
    setDropdownOpen(false);
    router.push(`/software/${slug}`);
  };

  const softwareColor = currentSoftware.color || "#4f46e5";

  return (
    <aside className="w-full md:w-64 shrink-0 border-r border-card-border bg-[#090d16]/60 backdrop-blur-md flex flex-col min-h-[calc(100vh-4rem)] p-4">
      {/* Workspace Header Selector */}
      <div className="relative mb-6">
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="w-full flex items-center justify-between p-3 rounded-xl border border-card-border bg-white/5 hover:bg-white/10 transition-all group"
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center text-white shrink-0 shadow-md"
              style={{ backgroundColor: softwareColor }}
            >
              <Box className="h-4 w-4" />
            </div>
            <div className="flex flex-col text-left overflow-hidden">
              <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider">
                Workspace
              </span>
              <span className="text-sm font-bold text-white truncate group-hover:text-brand-primary transition-colors">
                {currentSoftware.name}
              </span>
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-gray-400 transition-transform duration-200 shrink-0 ${
              dropdownOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown de outros softwares permitidos */}
        {dropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#0c1220] border border-card-border rounded-xl p-2 shadow-2xl animate-in fade-in zoom-in-95 max-h-64 overflow-y-auto">
            <div className="text-[10px] font-bold text-gray-500 uppercase px-3 py-1.5">
              Meus Workspaces ({authorizedSoftwares.length})
            </div>
            {authorizedSoftwares.map(soft => {
              const active = soft.id === currentSoftware.id;
              return (
                <button
                  key={soft.id}
                  type="button"
                  onClick={() => handleSwitchSoftware(soft.slug)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-left transition-all ${
                    active
                      ? "bg-brand-primary/20 text-white font-semibold border border-brand-primary/40"
                      : "text-gray-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <div
                    className="h-6 w-6 rounded-md flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: soft.color || "#4f46e5" }}
                  >
                    {soft.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="truncate">{soft.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Links de navegação contextual do workspace */}
      <nav className="flex-1 space-y-1">
        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-3 mb-2">
          Módulos — {currentSoftware.name}
        </div>
        {navItems.map(item => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-gradient-to-r from-brand-primary/20 to-brand-secondary/10 text-white font-semibold border border-brand-primary/30 shadow-sm"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className={isActive ? "text-brand-primary" : "text-gray-400"}>
                {item.icon}
              </div>
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Rodapé do Sidebar */}
      <div className="mt-auto pt-4 border-t border-card-border/60">
        <Link
          href="/"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 transition-all"
        >
          <ShieldCheck className="h-4 w-4 text-brand-primary" />
          Voltar ao Painel Geral
        </Link>
      </div>
    </aside>
  );
}
