export type RoleKey =
  | "adulto_mayor"
  | "cuidador"
  | "responsable"
  | "medico"
  | "ingenieria";

export type RoleConfig = {
  key: RoleKey;
  shortLabel: string;
  label: string;
  description: string;
  defaultTheme: "light" | "dark";
  showRail: boolean;
  allowedRoutes: string[];
};

export const ROLE_LIST: RoleConfig[] = [
  {
    key: "adulto_mayor",
    shortLabel: "1. Adulto Mayor",
    label: "Vista Adulto Mayor",
    description: "Interfaz simplificada WCAG AAA · Autonomía y botón amplio de cancelación (RN-01)",
    defaultTheme: "light",
    showRail: false,
    allowedRoutes: ["/", "/manual"],
  },
  {
    key: "cuidador",
    shortLabel: "2. Cuidador",
    label: "Vista Cuidador",
    description: "Semáforo de tranquilidad en 2 segundos + línea de tiempo cotidiana",
    defaultTheme: "light",
    showRail: true,
    allowedRoutes: ["/", "/alertas", "/manual", "/settings"],
  },
  {
    key: "responsable",
    shortLabel: "3. Responsable",
    label: "Vista Persona Responsable",
    description: "Red de apoyo, alertas móviles ntfy, salud del nodo RF-01 y bitácora CSV",
    defaultTheme: "light",
    showRail: true,
    allowedRoutes: ["/", "/alertas", "/nodos", "/bitacora", "/manual", "/settings"],
  },
  {
    key: "medico",
    shortLabel: "4. Doctor / Paramédico",
    label: "Vista Doctor / Paramédico",
    description: "Triage priorizado, cronómetro long lie en vivo y verificación de entrega NVS",
    defaultTheme: "dark",
    showRail: true,
    allowedRoutes: ["/", "/alertas", "/bitacora", "/resultados", "/settings"],
  },
  {
    key: "ingenieria",
    shortLabel: "5. Ingeniería TT",
    label: "Vista Ingeniería TT (ESCOM)",
    description: "Telemetría FreeRTOS Dual-Core, simulador PH-05/PH-06/RNF-04 y resultados SisFall",
    defaultTheme: "dark",
    showRail: true,
    allowedRoutes: ["/", "/alertas", "/nodos", "/bitacora", "/resultados", "/manual", "/settings"],
  },
];

export const ROLE_MAP: Record<RoleKey, RoleConfig> = Object.fromEntries(
  ROLE_LIST.map((r) => [r.key, r])
) as Record<RoleKey, RoleConfig>;
