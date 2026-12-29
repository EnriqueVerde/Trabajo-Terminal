"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Breadcrumbs, pathnameToCrumbs } from "@/components/ui/Breadcrumbs";
import { ROLE_MAP } from "@/lib/constants/roles";
import { useAuthStore } from "@/stores/auth.store";
import { useUIStore } from "@/stores/ui.store";
import clsx from "clsx";

const CommandPalette = dynamic(
  () => import("@/components/ui/CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, fetchSession } = useAuthStore();
  const { activeRole } = useUIStore();
  const roleCfg = ROLE_MAP[activeRole];

  useEffect(() => {
    fetchSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  if (status === "idle" || status === "loading" || status === "unauthenticated") {
    return (
      <div style={{ padding: "var(--space-6)" }}>
        <div className="skeleton" style={{ height: 32, width: 220, marginBottom: "var(--space-4)" }} />
        <div className="skeleton" style={{ height: 140, width: "100%" }} />
      </div>
    );
  }

  return (
    <div>
      <Sidebar />
      <div className={clsx("shell-content", !roleCfg?.showRail && "no-rail")}>
        <Topbar />
        <main style={{ padding: "var(--space-6)", maxWidth: 1280, margin: "0 auto" }}>
          {activeRole !== "adulto_mayor" && (
            <div style={{ marginBottom: "var(--space-4)" }}>
              <Breadcrumbs crumbs={pathnameToCrumbs(pathname)} />
            </div>
          )}
          {children}
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
