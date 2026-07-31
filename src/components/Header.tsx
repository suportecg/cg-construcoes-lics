"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  User,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState<{ full_name: string; role: string } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchUserAndSoftwares = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!isMounted) return;

      if (user) {
        const { data } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).single();
        if (!isMounted) return;

        const fullName =
          data?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Usuário";
        const role = data?.role || user.user_metadata?.role || "ADMIN";

        setProfile({
          full_name: fullName,
          role: role,
        });
      } else {
        setProfile({ full_name: "Deslogado", role: "" });
      }
    };

    fetchUserAndSoftwares();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      fetchUserAndSoftwares();
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [pathname, supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  // Não renderizar Header na página de Login ou Rotas de Autenticação
  if (pathname.startsWith("/login") || pathname.startsWith("/auth")) return null;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-card-border/80 bg-[#090d16]/85 backdrop-blur-xl shadow-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo & Contexto */}
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-primary via-indigo-600 to-brand-secondary shadow-lg shadow-brand-primary/25 transition-transform duration-300 group-hover:scale-105">
              <ShieldCheck className="h-5 w-5 text-white" />
              <div className="absolute inset-0 rounded-xl bg-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-gray-100 to-gray-300 bg-clip-text text-transparent group-hover:from-brand-primary group-hover:to-brand-secondary transition-all duration-300 leading-tight">
                LicenceControl
              </span>
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider leading-none">
                Gestão Multisoftware
              </span>
            </div>
          </Link>
        </div>

        {/* User Profile & Logout */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 px-3.5 py-1.5 rounded-2xl border border-card-border/80 bg-[#161e2f]/70 backdrop-blur-md shadow-sm">
            <div
              className={`h-8 w-8 rounded-xl flex items-center justify-center border font-extrabold text-xs shadow-sm ${
                profile?.role === "SUPER_ADMIN"
                  ? "bg-amber-500/20 border-amber-500/30 text-amber-400"
                  : "bg-emerald-500/20 border-emerald-500/30 text-emerald-400"
              }`}
            >
              {profile?.role === "SUPER_ADMIN" ? "★" : <User className="h-4 w-4" />}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-gray-200 truncate max-w-[130px]">
                {profile?.full_name || "Carregando..."}
              </span>
              <span
                className={`text-[9px] font-extrabold uppercase tracking-widest ${
                  profile?.role === "SUPER_ADMIN" ? "text-amber-400" : "text-emerald-400"
                }`}
              >
                {profile?.role || "ADMIN"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-red-400 transition-colors"
              title="Sair"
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
