import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";
import { EnvironmentBanner } from "@/components/layout/EnvironmentBanner";
import { Providers } from "./providers";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "TT 2027-A165 | Monitoreo IoT de Asistencia Geriátrica — IPN ESCOM",
  description:
    "Panel receptor de alertas Edge Computing (ESP32-S3 + Filtro de Kalman + SVM RBF) para asistencia geriátrica — Trabajo Terminal 2027-A165, ESCOM-IPN.",
};

const THEME_INIT_SCRIPT = `
  try {
    var raw = localStorage.getItem('trabajo-terminal-ui');
    var theme = raw ? JSON.parse(raw).state.theme : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <EnvironmentBanner />
        <NextTopLoader color="#750946" showSpinner={false} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
