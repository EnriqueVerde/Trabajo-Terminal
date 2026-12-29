"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { MAIN_MENU_ITEMS, MODULE_MENU_ITEMS } from "@/lib/constants/nav";
import { ROLE_MAP } from "@/lib/constants/roles";
import { useUIStore } from "@/stores/ui.store";
import clsx from "clsx";

export function Sidebar() {
  const pathname = usePathname();
  const { activeRole, theme, toggleTheme } = useUIStore();
  const roleCfg = ROLE_MAP[activeRole];

  const { data } = useQuery<{ alerts: Array<{ id: string }> }>({
    queryKey: ["active-alerts-bell"],
    queryFn: async () => {
      const res = await fetch("/api/alerts?status=ACTIVA&limit=6");
      if (!res.ok) return { alerts: [] };
      return res.json();
    },
    refetchInterval: 8000,
  });

  if (!roleCfg?.showRail) return null;

  const allItems = [...MAIN_MENU_ITEMS, ...MODULE_MENU_ITEMS].filter((item) =>
    roleCfg.allowedRoutes.includes(item.href)
  );
  const activeCount = data?.alerts?.length ?? 0;

  return (
    <aside className="icon-rail" aria-label="Navegación principal">
      <div className="rail-top">
        <Link href="/" className="rail-brand" title="TT 2027-A165 · IPN ESCOM">
          <Image src="/escudo-ipn.png" alt="IPN" width={28} height={28} />
        </Link>

        <div className="rail-divider" />

        <nav className="rail-nav">
          {allItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                className={clsx("rail-btn", active && "active")}
                title={item.label}
              >
                <Icon size={19} />
                {item.href === "/alertas" && activeCount > 0 && (
                  <span className="rail-badge">{activeCount}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <button
        className="rail-btn"
        onClick={toggleTheme}
        title={theme === "light" ? "Cambiar a Comando Oscuro" : "Cambiar a Clínico Claro"}
      >
        {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
      </button>

      <style jsx>{`
        .icon-rail {
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          width: var(--sidebar-width);
          background: var(--color-sidebar-bg);
          border-right: 1px solid var(--color-border);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: var(--space-3) 0;
          z-index: 40;
        }
        .rail-top {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--space-3);
        }
        .rail-brand {
          width: 40px;
          height: 40px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(117, 9, 70, 0.12);
        }
        .rail-divider {
          width: 24px;
          height: 1px;
          background: var(--color-border);
        }
        .rail-nav {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
        }
        :global(.rail-btn) {
          position: relative;
          width: 40px;
          height: 40px;
          border-radius: 11px;
          border: none;
          background: transparent;
          color: var(--color-sidebar-text);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background var(--transition-fast), color var(--transition-fast);
        }
        :global(.rail-btn:hover) {
          background: var(--color-sidebar-bg-hover);
          color: var(--color-text-primary);
        }
        :global(.rail-btn.active) {
          background: rgba(117, 9, 70, 0.15);
          color: var(--color-primary-500);
        }
        .rail-badge {
          position: absolute;
          top: 2px;
          right: 2px;
          min-width: 16px;
          height: 16px;
          padding: 0 4px;
          border-radius: 999px;
          background: var(--color-danger);
          color: #ffffff;
          font-size: 10px;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        @media (max-width: 820px) {
          .icon-rail {
            display: none;
          }
        }
      `}</style>
    </aside>
  );
}
