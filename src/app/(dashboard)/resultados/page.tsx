"use client";

import { BarChart3, CheckCircle2, Clock, Database, FlaskConical, Target } from "lucide-react";

const CLASSIFIER_COMPARISON = [
  {
    name: "Línea base: umbral fijo (2.86 g)",
    se: 95.1,
    seCi: "[93.9, 96.0]",
    sp: 75.1,
    spCi: "[73.4, 76.7]",
    precision: 71.7,
    f1: "0.817",
    falseAlarms: 675,
    auc: "0.934",
    highlight: false,
    note: "Alta tasa de falsos positivos en ADL vigorosas (D06, D18, D19).",
  },
  {
    name: "Regla de dos etapas + Filtro de Kalman (LOSO)",
    se: 94.3,
    seCi: "[93.2, 95.3]",
    sp: 98.2,
    spCi: "[97.6, 98.6]",
    precision: 97.1,
    f1: "0.957",
    falseAlarms: 50,
    auc: "—",
    highlight: false,
    note: "Reduce falsas alarmas en 92.6 %; sensibilidad puntual ligeramente bajo meta de 95 %.",
  },
  {
    name: "SVM RBF (7 características, validación LOSO)",
    se: 97.7,
    seCi: "[96.9, 98.3]",
    sp: 98.2,
    spCi: "[97.7, 98.7]",
    precision: 97.3,
    f1: "0.975",
    falseAlarms: 48,
    auc: "0.997",
    highlight: true,
    note: "Supera ambas metas (Se ≥ 95 %, Sp ≥ 90 %); −92.9 % falsas alarmas (McNemar χ² = 594.4, p < 0.001). 188 vectores = 6,076 B.",
  },
];

const FEATURES_AUC = [
  { name: "Pico de SMV (g)", fallMed: "6.20 g", adlMed: "1.73 g", auc: 0.934 },
  { name: "Velocidad angular máxima (°/s)", fallMed: "385.6 °/s", adlMed: "133.8 °/s", auc: 0.926 },
  { name: "Cambio de inclinación Kalman (°)", fallMed: "63.3°", adlMed: "0.1°", auc: 0.920 },
  { name: "Inclinación post-impacto Kalman (°)", fallMed: "86.5°", adlMed: "17.7°", auc: 0.914 },
  { name: "Valle previo al impacto (g)", fallMed: "0.31 g", adlMed: "0.74 g", auc: 0.788 },
  { name: "Varianza tras impacto (g²)", fallMed: "1.6×10⁻⁴", adlMed: "3.6×10⁻⁴", auc: 0.636 },
];

const HYPOTHESES = [
  {
    id: "H1",
    desc: "Menor tasa de falsos positivos del clasificador con Kalman frente a umbral fijo (McNemar).",
    status: "Evidencia preliminar favorable",
    badge: "badge-success",
    detail: "Falsas alarmas: 675 → 48 (−92.9 %); χ² = 594.4, p < 0.001. Contraste formal sobre ADL en TT-II.",
  },
  {
    id: "H2",
    desc: "Mayor área bajo la curva ROC del modelo propuesto frente a línea base (DeLong).",
    status: "AUC 0.997 vs 0.934",
    badge: "badge-success",
    detail: "Prueba formal de DeLong con intervalos al 95 % programada al congelar el clasificador en TT-II.",
  },
  {
    id: "H3",
    desc: "Latencia mediana de procesamiento en nodo Edge ESP32 < 250 ms (Wilcoxon).",
    status: "Pendiente hardware (PH-01)",
    badge: "badge-warning",
    detail: "Referencia en PC: 0.3 ms por ventana de 2 s (0.7 µs/muestra). Validación directa en ESP32-S3 en TT-II.",
  },
  {
    id: "H4",
    desc: "No inferioridad de tasa de falsos positivos en adultos mayores vs jóvenes (δ = 5 pp, Bootstrap).",
    status: "Sostenida preliminarmente",
    badge: "badge-success",
    detail: "Regla 2 etapas (15 ADL comunes): 2.2 % mayores vs 2.0 % jóvenes (límite unilateral +1.5 pp < 5 pp).",
  },
];

const TT2_HARDWARE_TESTS = [
  { id: "PH-01", name: "Latencia de procesamiento", criterion: "Mediana < 250 ms (Wilcoxon, ≥ 100 ejecuciones)", req: "RNF-01" },
  { id: "PH-02", name: "Memoria Heap", criterion: "Uso < 60 % de 512 KB SRAM durante 1 h continua", req: "RNF-02" },
  { id: "PH-03", name: "Adquisición I2C", criterion: "MPU-6050 a 200 Hz (14 B/ráfaga, Δt = 5 ± 0.1 ms, 10 min)", req: "RF-02" },
  { id: "PH-04", name: "Concordancia C vs Python", criterion: "Coincidencia de clasificación ≥ 99 % sobre SisFall", req: "RNF-03" },
  { id: "PH-05", name: "Continuidad sin red", criterion: "100 % de alertas retenidas en Flash NVS entregadas al reconectar", req: "RF-04, RNF-05" },
  { id: "PH-06", name: "Simulación de alerta web", criterion: "100 % recibidas con hora y tipo; 0 mensajes con señal cruda", req: "RF-04, RF-06, RNF-04" },
  { id: "PH-07", name: "Autonomía de batería", criterion: "Descarga continua LiPo 1000 mAh (cota teórica ≈ 7.2 h)", req: "Sección 5.3" },
];

export default function ResultadosPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-1)" }}>
            <span className="badge badge-guinda">Sección 16 · Resultados Preliminares TT-I</span>
            <span className="badge badge-success">Validación LOSO (38 sujetos)</span>
          </div>
          <h1 className="page-title">Validación Algorítmica — SisFall, Kalman y SVM</h1>
          <p className="page-subtitle">
            Resultados reproducibles obtenidos con semilla fija (42) sobre 4,505 grabaciones reales de SisFall (15.86 millones de muestras a 200 Hz).
          </p>
        </div>
      </div>

      {/* KPIs de TT-I */}
      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-label"><span>Sensibilidad SVM</span><Target size={15} color="var(--color-success)" /></div>
          <div className="stat-value" style={{ color: "var(--color-success)" }}>97.7 %</div>
          <div className="stat-sub">IC95 [96.9, 98.3] % · Meta ≥ 95.0 %</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Especificidad SVM</span><CheckCircle2 size={15} color="var(--color-success)" /></div>
          <div className="stat-value" style={{ color: "var(--color-success)" }}>98.2 %</div>
          <div className="stat-sub">IC95 [97.7, 98.7] % · Meta ≥ 90.0 %</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Área bajo ROC (AUC)</span><BarChart3 size={15} color="var(--color-guinda)" /></div>
          <div className="stat-value">0.997</div>
          <div className="stat-sub">F1-Score: 0.975 · Precisión: 97.3 %</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Reducción falsas alarmas</span><FlaskConical size={15} color="var(--color-guinda)" /></div>
          <div className="stat-value">−92.9 %</div>
          <div className="stat-sub">De 675 (umbral fijo) a 48 en 2,707 ADL</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label"><span>Sábana SisFall</span><Database size={15} /></div>
          <div className="stat-value">4,505</div>
          <div className="stat-sub">1,798 caídas · 2,707 ADL · 19/19 PU y 9/9 PD OK</div>
        </div>
      </div>

      {/* Comparativa de detectores (Tabla 44) */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <h2 style={{ margin: "0 0 var(--space-1)", fontSize: "var(--text-lg)" }}>
          Comparativa de Detectores en Validación LOSO (Tabla 44)
        </h2>
        <p style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
          Evaluación por grabación dejando un sujeto fuera (38 pliegues sin fuga de participantes).
        </p>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Detector</th>
                <th>Sensibilidad</th>
                <th>Especificidad</th>
                <th>Precisión</th>
                <th>F1</th>
                <th>Falsas alarmas</th>
                <th>AUC ROC</th>
              </tr>
            </thead>
            <tbody>
              {CLASSIFIER_COMPARISON.map((row) => (
                <tr
                  key={row.name}
                  style={row.highlight ? { background: "rgba(117, 9, 70, 0.06)" } : undefined}
                >
                  <td>
                    <div style={{ fontWeight: row.highlight ? 700 : 600 }}>
                      {row.name}{" "}
                      {row.highlight && <span className="badge badge-guinda" style={{ marginLeft: 6 }}>Candidato TT-II</span>}
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-muted)", marginTop: 2 }}>
                      {row.note}
                    </div>
                  </td>
                  <td>
                    <strong>{row.se} %</strong>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>{row.seCi}</div>
                  </td>
                  <td>
                    <strong>{row.sp} %</strong>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>{row.spCi}</div>
                  </td>
                  <td>{row.precision} %</td>
                  <td><strong>{row.f1}</strong></td>
                  <td>
                    <span className={`badge ${row.falseAlarms <= 50 ? "badge-success" : "badge-danger"}`}>
                      {row.falseAlarms} / 2,707
                    </span>
                  </td>
                  <td><strong>{row.auc}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Características discriminantes (Tabla 38) + Filtro de Kalman (Tabla 42) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "var(--space-5)" }}>
        <div className="card" style={{ padding: "var(--space-5)" }}>
          <h2 style={{ margin: "0 0 var(--space-1)", fontSize: "var(--text-lg)" }}>
            Poder Discriminante por Característica (Tabla 38)
          </h2>
          <p style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
            Medianas por clase y AUC ROC individual sobre las 4,505 grabaciones (PI-1).
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            {FEATURES_AUC.map((f) => (
              <div key={f.name}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)", marginBottom: 4 }}>
                  <strong>{f.name}</strong>
                  <span>AUC <strong>{f.auc.toFixed(3)}</strong></span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.round(f.auc * 100)}%`, background: "var(--color-guinda)" }}
                  />
                </div>
                <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", marginTop: 2 }}>
                  Mediana Caídas: {f.fallMed} · Mediana ADL: {f.adlMed}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: "var(--space-5)" }}>
          <h2 style={{ margin: "0 0 var(--space-1)", fontSize: "var(--text-lg)" }}>
            Filtro de Kalman con R Adaptativa (Tabla 42)
          </h2>
          <p style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
            Validación con señal IMU simulada de ángulo conocido (sesgo 2 °/s, ruido 1 °/s, golpes de 1.5 g).
          </p>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Escenario</th>
                  <th>Kalman</th>
                  <th>Solo Acc.</th>
                  <th>Solo Giro.</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Reposo 0° / 45° / 90° (MAE)</td>
                  <td><strong style={{ color: "var(--color-success)" }}>0.29°–0.30°</strong></td>
                  <td>0.91°–0.93°</td>
                  <td>35.1°</td>
                </tr>
                <tr>
                  <td>Balanceo ±30° + 2 golpes 1.5 g (RMSE)</td>
                  <td>
                    <strong style={{ color: "var(--color-success)" }}>0.95° (R adapt.)</strong>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>7.90° con R fija</div>
                  </td>
                  <td>8.48°</td>
                  <td>24.35°</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: "var(--space-4)", padding: "var(--space-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>
            <strong>Impacto del modelo en el nodo ESP32-S3:</strong> La ventana de 400 muestras ocupa <strong>9.4 KB (1.8 %)</strong> y los 188 vectores de soporte de la SVM ocupan <strong>6,076 B (1.2 %)</strong> de los 512 KB de SRAM interna.
          </div>
        </div>
      </div>

      {/* Contraste de hipótesis H1-H4 */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <h2 style={{ margin: "0 0 var(--space-4)", fontSize: "var(--text-lg)" }}>
          Estado de las Hipótesis de Investigación (Sección 4.2 y 16)
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "var(--space-3)" }}>
          {HYPOTHESES.map((h) => (
            <div key={h.id} style={{ padding: "var(--space-4)", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)", marginBottom: 6 }}>
                <strong style={{ color: "var(--color-guinda)" }}>{h.id}</strong>
                <span className={`badge ${h.badge}`}>{h.status}</span>
              </div>
              <div style={{ fontSize: "var(--text-sm)", fontWeight: 500, marginBottom: 6 }}>{h.desc}</div>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-text-secondary)" }}>{h.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Pruebas de hardware TT-II (Tabla 45) */}
      <div className="card" style={{ padding: "var(--space-5)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-3)" }}>
          <Clock size={18} color="var(--color-guinda)" />
          <h2 style={{ margin: 0, fontSize: "var(--text-lg)" }}>
            Plan de Pruebas de Hardware Programadas para TT-II (Tabla 45)
          </h2>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Prueba</th>
                <th>Criterio de aceptación</th>
                <th>Requisito</th>
              </tr>
            </thead>
            <tbody>
              {TT2_HARDWARE_TESTS.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.id}</strong></td>
                  <td>{t.name}</td>
                  <td style={{ fontSize: "var(--text-xs)" }}>{t.criterion}</td>
                  <td><span className="badge badge-neutral">{t.req}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
