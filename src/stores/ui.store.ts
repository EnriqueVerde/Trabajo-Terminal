"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ROLE_MAP, type RoleKey } from "@/lib/constants/roles";

type UIState = {
  sidebarCollapsed: boolean;
  openNavGroups: string[];
  commandPaletteOpen: boolean;
  theme: "light" | "dark";
  activeRole: RoleKey;
  toggleSidebar: () => void;
  toggleNavGroup: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setTheme: (theme: "light" | "dark") => void;
  setActiveRole: (role: RoleKey) => void;
};

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: true,
      openNavGroups: [],
      commandPaletteOpen: false,
      theme: "dark",
      activeRole: "ingenieria",

      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),

      toggleNavGroup: (id) => {
        const open = get().openNavGroups;
        set({
          openNavGroups: open.includes(id)
            ? open.filter((g) => g !== id)
            : [...open, id],
        });
      },

      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

      setTheme: (theme) => {
        if (typeof document !== "undefined") {
          document.documentElement.setAttribute("data-theme", theme);
        }
        set({ theme });
      },

      toggleTheme: () => {
        const next = get().theme === "light" ? "dark" : "light";
        if (typeof document !== "undefined") {
          document.documentElement.setAttribute("data-theme", next);
        }
        set({ theme: next });
      },

      setActiveRole: (role) => {
        const nextTheme = ROLE_MAP[role]?.defaultTheme ?? get().theme;
        if (typeof document !== "undefined") {
          document.documentElement.setAttribute("data-theme", nextTheme);
        }
        set({ activeRole: role, theme: nextTheme });
      },
    }),
    {
      name: "trabajo-terminal-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        openNavGroups: state.openNavGroups,
        theme: state.theme,
        activeRole: state.activeRole,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && typeof document !== "undefined") {
          document.documentElement.setAttribute("data-theme", state.theme);
        }
      },
    }
  )
);
