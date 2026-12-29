import type { LucideIcon } from "lucide-react";
import {
  Home,
  Settings2,
  AlertTriangle,
  Cpu,
  ScrollText,
  BarChart3,
  BookOpen,
} from "lucide-react";

export type NavSubItem = {
  label: string;
  href: string;
  permission?: string;
  requiresModule?: string | string[];
};

export type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  moduleKey?: string;
  color?: string;
  subItems?: NavSubItem[];
};

/** Items siempre visibles, sin gating por módulo/permiso. */
export const MAIN_MENU_ITEMS: NavItem[] = [
  { id: "home", label: "Centro de Monitoreo", icon: Home, href: "/" },
  { id: "settings", label: "Configuración", icon: Settings2, href: "/settings" },
];

/** Módulos del sistema IoT de asistencia geriátrica (TT 2027-A165). */
export const MODULE_MENU_ITEMS: NavItem[] = [
  {
    id: "alertas",
    label: "Alertas (RF-06)",
    icon: AlertTriangle,
    href: "/alertas",
    moduleKey: "alerts",
    color: "#e04452",
  },
  {
    id: "nodos",
    label: "Nodos Edge (RF-01)",
    icon: Cpu,
    href: "/nodos",
    moduleKey: "nodes",
    color: "#750946",
  },
  {
    id: "bitacora",
    label: "Bitácora (RF-05)",
    icon: ScrollText,
    href: "/bitacora",
    moduleKey: "logs",
    color: "#2563eb",
  },
  {
    id: "resultados",
    label: "Resultados TT-I",
    icon: BarChart3,
    href: "/resultados",
    moduleKey: "results",
    color: "#1e9e63",
  },
  {
    id: "manual",
    label: "Manual de Usuario",
    icon: BookOpen,
    href: "/manual",
    moduleKey: "manual",
    color: "#d9822b",
  },
];
