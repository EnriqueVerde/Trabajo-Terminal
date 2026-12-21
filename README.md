# Trabajo Terminal — Aplicación Web Dashboard (IPN)

Aplicación web full-stack tipo *dashboard* construida con **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Prisma ORM** y **MySQL 8.4** sobre Docker. Incluye autenticación real basada en sesiones opacas en base de datos, identidad gráfica institucional del **Instituto Politécnico Nacional (IPN)** (paleta Guinda Pantone 222 C y Cool Gray 10 C), soporte para modo claro/oscuro y una arquitectura modular lista para escalar con nuevos módulos.

---

## Características Principales

- **Autenticación real con MySQL y sesiones opacas:**
  - Contraseñas cifradas con `bcryptjs` (10 rondas).
  - Sesiones almacenadas en la tabla `Session` con vigencia de **7 días** y cookie `httpOnly` (`SameSite=Lax`, `Secure` en producción).
  - Doble capa de protección: **Middleware en Edge** (`src/middleware.ts`) para redirección rápida + verificación real contra MySQL en servidor (`getSessionUser()` y `GET /api/auth/me`).
- **Identidad visual institucional (IPN) y temas:**
  - Tokens de diseño CSS en `src/styles/globals.css` basados en el Manual de Identidad Gráfica del IPN (`#750946` Guinda y `#636569` Cool Gray) y escudo institucional en `public/escudo-ipn.png`.
  - Modo claro y oscuro persistido en `localStorage` (`trabajo-terminal-ui`), con script de inicialización en `<head>` para evitar parpadeos (*FOUC*).
- **Interfaz de Dashboard lista para producción:**
  - **Sidebar colapsable** con secciones, grupos desplegables e indicador de ruta activa.
  - **Topbar fija** con disparador de búsqueda, selector de *workspace*, campana de notificaciones, interruptor de tema y menú de usuario.
  - **Paleta de comandos (`⌘K` / `Ctrl+K`)** con navegación por teclado (`↑`, `↓`, `Enter`, `Esc`).
  - **Breadcrumbs dinámicos** generados a partir de la ruta actual.
  - **Diálogos de confirmación imperativos** (`useConfirm()`) y notificaciones *toast* con `sonner`.
  - **Barra de progreso de navegación** (`nextjs-toploader`) y **banner de entorno opcional** (`NEXT_PUBLIC_ENV_LABEL`).
- **Infraestructura de desarrollo reproducible:**
  - Base de datos MySQL 8.4 levantada con `docker-compose.yml` (puerto `3406` en el host) con *healthcheck* y volumen persistente.
  - Migraciones versionadas y *seed* automático con usuario de demostración.

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Framework** | Next.js `15.1` (App Router), React `19`, TypeScript `5.4` |
| **Base de datos y ORM** | MySQL `8.4` (Docker), Prisma `5.22` |
| **Autenticación** | Cookies `httpOnly` + tabla `Session` + `bcryptjs` |
| **Estado y Fetching** | Zustand `5` (con `persist`), TanStack React Query `5` |
| **UI y Experiencia** | CSS Design Tokens, `lucide-react`, `sonner`, `nextjs-toploader`, `clsx` |
| **Entorno** | Node.js `>= 20.0.0`, Docker / Docker Compose, `tsx` |

---

## Estructura del Proyecto

```text
Trabajo-Terminal/
├── docker-compose.yml                  # Servicio MySQL 8.4 (puerto 3406) con volumen persistente
├── next.config.js                      # Configuración de Next.js
├── package.json                        # Scripts npm y dependencias
├── .env.example                        # Plantilla de variables de entorno
├── public/
│   └── escudo-ipn.png                  # Escudo institucional del IPN
├── prisma/
│   ├── schema.prisma                   # Modelos User y Session (MySQL)
│   ├── seed.ts                         # Script de carga del usuario demo
│   └── migrations/                     # Migraciones SQL de Prisma
└── src/
    ├── middleware.ts                   # Protección Edge de rutas públicas/privadas
    ├── app/
    │   ├── layout.tsx                  # Layout raíz, carga de tema, banner y TopLoader
    │   ├── providers.tsx               # QueryClientProvider, ConfirmProvider y Toaster
    │   ├── (auth)/login/               # Pantalla de inicio de sesión y fondo decorativo
    │   ├── (dashboard)/                # Rutas protegidas (Inicio, Configuración, Módulo ejemplo)
    │   └── api/auth/                   # Endpoints REST: login, logout y me
    ├── components/
    │   ├── layout/                     # Sidebar, Topbar, NotificationBell, EnvironmentBanner
    │   └── ui/                         # CommandPalette, Breadcrumbs, ConfirmDialog
    ├── lib/
    │   ├── prisma.ts                   # Instancia singleton de PrismaClient
    │   ├── session.ts                  # createSession, getSessionUser, destroySession
    │   ├── constants/nav.ts            # Configuración del menú y módulos del Sidebar
    │   └── hooks/useKeyPress.ts        # Hook de atajos de teclado (⌘K, Esc)
    ├── stores/
    │   ├── auth.store.ts               # Estado de sesión en memoria (Zustand)
    │   └── ui.store.ts                 # Estado de UI persistido (tema, sidebar, grupos)
    └── styles/
        └── globals.css                 # Tokens de diseño IPN (light/dark) y estilos base
```

---

## Requisitos Previos

- **Node.js** `>= 20.0.0` y **npm**
- **Docker** y **Docker Compose** (para levantar la base de datos MySQL 8.4)

---

## Instalación y Puesta en Marcha

### 1. Clonar el repositorio

```bash
git clone https://github.com/EnriqueVerde/Trabajo-Terminal.git
cd Trabajo-Terminal
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Copia el archivo de ejemplo `.env.example` a `.env`:

```bash
cp .env.example .env
```

Variables disponibles:

| Variable | Descripción | Valor por defecto (`.env.example`) |
| :--- | :--- | :--- |
| `DATABASE_URL` | Cadena de conexión a MySQL para Prisma | `mysql://tt_user:tt_pass@localhost:3406/trabajo_terminal` |
| `SESSION_COOKIE_NAME` | Nombre de la cookie `httpOnly` de sesión | `tt_session` |
| `NEXT_PUBLIC_ENV_LABEL` | *(Opcional)* Texto para mostrar en el banner superior de entorno (ej. `DEV` o `QA`) | *(sin definir / oculto)* |

### 4. Levantar MySQL con Docker

```bash
npm run docker:up
```

Esto inicia el contenedor `trabajo-terminal-mysql` (MySQL 8.4) escuchando en `localhost:3406`.

### 5. Generar cliente Prisma, ejecutar migraciones y cargar datos iniciales

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 6. Iniciar el servidor de desarrollo

```bash
npm run dev
```

La aplicación estará disponible en **[http://localhost:3200](http://localhost:3200)**.

### Credenciales de demostración

El script `prisma/seed.ts` crea automáticamente un usuario de prueba:

- **Email:** `demo@trabajoterminal.local`
- **Contraseña:** `demo1234`

---

## Scripts Disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia Next.js en modo desarrollo en el puerto `3200` |
| `npm run build` | Compila la aplicación para producción |
| `npm run start` | Ejecuta la aplicación compilada en el puerto `3200` |
| `npm run lint` | Ejecuta el linter de Next.js |
| `npm run docker:up` | Levanta el contenedor de MySQL en segundo plano |
| `npm run docker:down` | Detiene y elimina los contenedores de Docker Compose |
| `npm run db:generate` | Genera el cliente de Prisma a partir de `prisma/schema.prisma` |
| `npm run db:migrate` | Aplica migraciones en entorno de desarrollo |
| `npm run db:seed` | Ejecuta `prisma/seed.ts` para insertar el usuario demo |
| `npm run db:studio` | Abre Prisma Studio para explorar la base de datos visualmente |

---

## Arquitectura de Autenticación y Endpoints

### Flujo de sesión
1. El usuario envía sus credenciales desde `/login` hacia `POST /api/auth/login`.
2. El servidor busca el usuario en MySQL, verifica la contraseña con `bcryptjs.compare` y crea un registro en `Session` con expiración a 7 días.
3. Se establece la cookie `httpOnly` `tt_session` con el `token` opaco de la sesión.
4. En cada navegación:
   - `src/middleware.ts` valida la presencia de la cookie y redirige a `/login?redirect=<ruta>` si no existe.
   - `src/app/(dashboard)/layout.tsx` llama a `GET /api/auth/me` para validar la sesión real contra MySQL y cargar el perfil del usuario en Zustand.

### Endpoints de la API

| Método | Ruta | Descripción | Respuestas |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Autentica email y contraseña, crea sesión y establece cookie | `200 { user }`, `400`, `401` |
| `POST` | `/api/auth/logout` | Elimina la sesión en MySQL y borra la cookie | `200 { ok: true }` |
| `GET` | `/api/auth/me` | Verifica la sesión activa y devuelve el usuario actual | `200 { user }`, `401` |

### Modelo de Base de Datos (`prisma/schema.prisma`)

```prisma
model User {
  id           String    @id @default(cuid())
  email        String    @unique
  passwordHash String
  name         String
  createdAt    DateTime  @default(now())
  sessions     Session[]
}

model Session {
  token     String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
}
```

---

## Cómo Agregar Nuevos Módulos

1. **Crea la ruta del módulo** dentro de `src/app/(dashboard)/<tu-modulo>/page.tsx` (puedes tomar como plantilla `src/app/(dashboard)/modulo-ejemplo`).
2. **Regístralo en el Sidebar** agregando una entrada en `MODULE_MENU_ITEMS` dentro de `src/lib/constants/nav.ts` (con ícono de `lucide-react`, color de acento y `subItems` opcionales).
3. **Añádelo a la paleta de comandos (`⌘K`)** agregándolo al arreglo `ITEMS` en `src/components/ui/CommandPalette.tsx`.

---

## Flujo de Ramas

- `main`: rama estable principal.
- `dev`: rama de desarrollo e integración previa a *Pull Requests* hacia `main`.

---

## Autor

- **Enrique Ramírez Verde** — Trabajo Terminal (IPN)
