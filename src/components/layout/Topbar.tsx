"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, Sun, Moon, LogOut, UserCircle, Smartphone } from "lucide-react";
import { useAuthStore } from "@/stores/auth.store";
import { useUIStore } from "@/stores/ui.store";
import { MAIN_MENU_ITEMS, MODULE_MENU_ITEMS } from "@/lib/constants/nav";
import { ROLE_LIST, ROLE_MAP, type RoleKey } from "@/lib/constants/roles";
import { NotificationBell } from "./NotificationBell";
import clsx from "clsx";

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { theme, setTheme, activeRole, setActiveRole, setCommandPaletteOpen } = useUIStore();
  const [userOpen, setUserOpen] = useState(false);

  const roleCfg = ROLE_MAP[activeRole];
  const initials = (user?.name ?? "U").slice(0, 2).toUpperCase();

  const pillItems = [...MAIN_MENU_ITEMS, ...MODULE_MENU_ITEMS].filter(
    (item) => roleCfg.allowedRoutes.includes(item.href) && item.href !== "/settings"
  );

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  function handleSelectRole(nextRole: RoleKey) {
    setActiveRole(nextRole);
    const allowed = ROLE_MAP[nextRole].allowedRoutes;
    if (!allowed.includes(pathname)) {
      router.push("/");
    }
  }

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 30 }}>
      <header className="topbar">
        <div className="topbar-left">
          {!roleCfg.showRail && (
            <Image src="/escudo-ipn.png" alt="IPN" width={26} height={26} style={{ flexShrink: 0 }} />
          )}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: "var(--text-sm)" }}>TT 2027-A165</strong>
              <span className="badge badge-guinda">{roleCfg.label}</span>
            </div>
            <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>
              Asistencia Geriátrica Edge IoT · ESCOM-IPN
            </div>
          </div>
        </div>

        {/* Navegación superior limpia tipo píldora (Opción 1) */}
        <nav className="pill-nav" aria-label="Secciones">
          {pillItems.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link key={item.id} href={item.href} className={clsx("pill-link", active && "active")}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="topbar-actions">
          <div className="skin-toggle" role="group" aria-label="Estilo visual">
            <button
              className={clsx("skin-btn", theme === "light" && "active")}
              onClick={() => setTheme("light")}
              title="Clínico Claro (Opción 1)"
            >
              <Sun size={13} /> Claro
            </button>
            <button
              className={clsx("skin-btn", theme === "dark" && "active")}
              onClick={() => setTheme("dark")}
              title="Comando Biomédico Oscuro (Opción 2)"
            >
              <Moon size={13} /> Oscuro
            </button>
          </div>

          {activeRole !== "adulto_mayor" && (
            <>
              <button
                className="btn btn-ghost"
                style={{ padding: "6px 10px" }}
                onClick={() => setCommandPaletteOpen(true)}
                title="Paleta de comandos (Ctrl+K)"
              >
                <Search size={15} />
              </button>
              <NotificationBell />
            </>
          )}

          <div style={{ position: "relative" }}>
            <button className="avatar-btn" onClick={() => setUserOpen((o) => !o)} title={user?.name ?? "Perfil"}>
              {initials}
            </button>
            {userOpen && (
              <div className="dropdown-panel" style={{ right: 0, top: "calc(100% + 8px)", width: 230 }}>
                <div style={{ padding: "var(--space-2) var(--space-3)" }}>
                  <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{user?.name}</div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>{user?.email}</div>
                </div>
                <div className="dropdown-divider" />
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setUserOpen(false);
                    router.push("/settings");
                  }}
                >
                  <Smartphone size={16} /> Alertas al celular (ntfy)
                </button>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setUserOpen(false);
                    router.push("/settings");
                  }}
                >
                  <UserCircle size={16} /> Configuración
                </button>
                <button className="dropdown-item" onClick={handleLogout}>
                  <LogOut size={16} /> Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Selector rápido de los 5 perfiles */}
      <div className="role-bar" role="tablist" aria-label="Selector de perfil de interfaz">
        <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--color-text-muted)", marginRight: 4, whiteSpace: "nowrap" }}>
          Vista por rol:
        </span>
        {ROLE_LIST.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={activeRole === r.key}
            className={clsx("role-chip", activeRole === r.key && "active")}
            onClick={() => handleSelectRole(r.key)}
          >
            {r.shortLabel}
          </button>
        ))}
      </div>

      <style jsx>{`
        .topbar {
          min-height: var(--header-height);
          background: var(--color-bg-primary);
          border-bottom: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-3);
          padding: var(--space-2) var(--space-5);
          flex-wrap: wrap;
        }
        .topbar-left {
          display: flex;
          align-items: center;
          gap: var(--space-3);
        }
        .topbar-actions {
          display: flex;
          align-items: center;
          gap: var(--space-2);
        }
        .skin-toggle {
          display: inline-flex;
          padding: 3px;
          border-radius: var(--radius-md);
          background: var(--color-bg-secondary);
          border: 1px solid var(--color-border);
        }
        .skin-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border: none;
          background: transparent;
          color: var(--color-text-muted);
          font-size: var(--text-xs);
          font-weight: 600;
          padding: 4px 8px;
          border-radius: 6px;
          cursor: pointer;
        }
        .skin-btn.active {
          background: var(--color-bg-primary);
          color: var(--color-text-primary);
          box-shadow: var(--shadow-sm);
        }
        .avatar-btn {
          width: 34px;
          height: 34px;
          border-radius: var(--radius-full);
          background: var(--color-primary-500);
          color: #fff;
          border: none;
          font-weight: 700;
          font-size: var(--text-xs);
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
