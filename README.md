# Vulcania

[Consultar el Villarrica](https://vulcania-web.vercel.app/) · [Estado de actividad volcánica](https://rnvv.sernageomin.cl/eav) · [Cámaras y sismograma](https://rnvv.sernageomin.cl/datos?volcan=villarrica)

El mapa y el estado de actividad volcánica se pueden consultar sin iniciar sesión. El acceso por SMS se usa para las funciones comunitarias.

## De dónde salen los datos

- En producción, `GET /api/villarrica` abre la [página de estados de la RNVV](https://rnvv.sernageomin.cl/eav) en un navegador de servidor. Lee únicamente el enlace de Villarrica. Valida el nombre, la fecha visible y un único nivel EAV entre 0 y 5. La fecha que muestra el portal no incluye el año. La hora de consulta se indica por separado.
- Las visitas comparten una consulta por intervalo de cinco minutos. La primera visita tras un período de inactividad espera la nueva lectura. Al volver a la pestaña se comprueba la lectura. Si falta la ficha, es ambigua, falla el portal o han pasado 15 minutos desde la lectura, se muestra el enlace original y se omite el número. La estructura del portal puede cambiar. El servicio no sustituye a los organismos oficiales.
- Los niveles EAV de [SERNAGEOMIN](https://www.sernageomin.cl/rnvv/) describen la actividad volcánica. Las alertas territoriales competen a [SENAPRED](https://senapred.cl/). El mapa público ubica el volcán según su [ficha de la RNVV](https://rnvv.sernageomin.cl/volcanes/villarrica). Ningún radio, ruta o instrucción se deduce del EAV.
- Supabase conserva las sesiones, reportes y mensajes de la comunidad. Los avisos locales recientes aparecen por separado. Las zonas de ejemplo pertenecen al modo de simulación. La lista de puntos de encuentro está disponible dentro de la sesión.

## Stack

- Next.js 16 + React 19 + TypeScript strict
- Tailwind CSS + primitivas Radix/shadcn
- Supabase Auth, Postgres, RLS y Realtime en modo completo
- Leaflet 1.9.4 y [OpenStreetMap](https://www.openstreetmap.org/copyright) para cartografía. La demo solicita solo la vista actual, sin precarga masiva ni descarga para uso sin conexión. Para usos de alto tráfico, revisa la [política de teselas](https://operations.osmfoundation.org/policies/tiles/) y elige un proveedor con capacidad garantizada.
- Vitest + Testing Library + ESLint

## Modos de ejecución

### Demo offline

No requiere Supabase. Es una simulación local de portfolio: el estado inicial
es **Alerta Verde**, los datos se rotulan como demo y los avisos/mensajes se
mantienen en memoria mientras la pestaña está abierta.

```env
NEXT_PUBLIC_DEMO_MODE="true"
NEXT_PUBLIC_DEMO_READONLY="false"
NEXT_PUBLIC_DEMO_PHONE="+56 9 8765 4321"
NEXT_PUBLIC_ENABLE_ADMIN_PANEL="false"
```

El acceso demo valida el formato de teléfono chileno, pero no representa una
identidad real. No muestra un SMS ficticio ni crea una sesión Supabase.
El panel de operador de demo se puede habilitar con
`NEXT_PUBLIC_ENABLE_ADMIN_PANEL=true` para demostrar el flujo de emergencia;
sus cambios quedan rotulados como simulación y no llaman RPC ni persisten fuera
de la pestaña.

### Modo completo con Supabase

Requiere un proyecto Supabase y el proveedor **Phone Auth** habilitado para
OTP por SMS.

```env
NEXT_PUBLIC_DEMO_MODE="false"
NEXT_PUBLIC_SUPABASE_URL="https://TU-PROYECTO.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="TU_ANON_KEY"
SUPABASE_SERVICE_ROLE_KEY="TU_SERVICE_ROLE_KEY"
```

Las dos primeras variables se usan en el navegador. `SUPABASE_SERVICE_ROLE_KEY`
es solo para diagnósticos/operación local y nunca debe exponerse al cliente.
La sesión completa usa `signInWithOtp`/`verifyOtp`; no hay lookup de usuarios
ni sesión fabricada en `localStorage`.

### Navegador para consultar la RNVV

En Vercel, la función de Node usa Chromium para Linux. En macOS y Windows indica en `.env.local` la ruta absoluta al ejecutable de Chrome con `CHROME_EXECUTABLE_PATH`. Usa Node 22.17 o posterior de la rama 22, o Node 24. En modo demo la interfaz utiliza exclusivamente el simulador local. Para comprobar una lectura en modo completo, visita `/api/villarrica` y contrasta los tres campos con la ficha pública y la hora local de Chile.

## Inicio rápido

```bash
git clone https://github.com/sebitabravo/vulcania-web.git
cd vulcania-web
pnpm install
cp .env.example .env.local
# edita .env.local
pnpm dev
```

App local: <http://localhost:3000>

Si no defines Supabase, usa explícitamente `NEXT_PUBLIC_DEMO_MODE=true` para
evitar ambigüedad en CI y despliegues.

## Supabase desde cero

1. Crea un proyecto nuevo y habilita Phone Auth.
2. Ejecuta `scripts/init.sql` en el SQL Editor. El script crea el esquema,
   triggers de perfil, RLS, RPCs administrativas, auditoría, publicación
   Realtime y un seed verde simulado.
3. Registra un usuario mediante OTP.
4. Asigna `rol = 'operator'` o `rol = 'admin'` únicamente desde un canal
   administrativo confiable. La UI no otorga permisos: las RPC y RLS vuelven a
   validar el rol en Supabase.
5. Ejecuta `pnpm run doctor` con `SUPABASE_SERVICE_ROLE_KEY` para revisar entidades
   y permisos sin imprimir secretos. El doctor también verifica que
   `alertas_volcan`, `puntos_encuentro`, `avisos_comunidad` y `mensajes_chat`
   estén en `supabase_realtime`; si falla, vuelve a ejecutar `scripts/init.sql`
   antes de desplegar.

`scripts/init.sql` está pensado para una instalación limpia. Revisa cualquier
esquema existente antes de aplicarlo en un proyecto con datos.

## Scripts

```bash
pnpm dev               # desarrollo con Turbopack
pnpm lint              # ESLint
pnpm typecheck         # TypeScript sin emitir
pnpm test:run          # Vitest una vez
pnpm test:coverage     # cobertura V8
pnpm build             # build Next.js
pnpm validate-env      # validar variables sin imprimir valores
pnpm run doctor         # diagnóstico seguro de Supabase/demo
pnpm test-realtime     # smoke de Realtime; se omite en demo offline
pnpm run deploy            # gates locales; no despliega producción por defecto
pnpm run deploy -- --production # Vercel producción, solo con autorización explícita
```

Las notificaciones de navegador son opt-in desde el botón de campana del
encabezado. Solo se muestran para eventos entrantes cuando la pestaña está
oculta; no se solicita permiso al cargar la app.

El workflow `.github/workflows/ci.yml` repite los gates en cada pull request y
push a `main` con Node 22 y pnpm 10.10.0. `pnpm test:coverage` aplica el floor
global (80% statements/lines, 70% branches, 90% functions) y no incluye
artefactos generados por Next.

Gate recomendado antes de entregar:

```bash
pnpm lint && pnpm typecheck && pnpm test:run && pnpm test:coverage && pnpm build
git diff --check
```

## Seguridad y límites del demo

- Nunca subas `.env*` con credenciales reales.
- Rota claves si sospechas exposición; la anon key no reemplaza RLS.
- El modo demo no es un canal de emergencia ni una fuente científica.
- Contrasta siempre el nivel operativo y las instrucciones con SERNAGEOMIN,
  SENAPRED y autoridades locales.
- Las imágenes comunitarias están limitadas a 2 MB y se transportan como data
  URL temporal; para producción se debe migrar a Supabase Storage.
- El mapa conserva una lista textual accesible y enlaces externos de navegación;
  la cartografía no sustituye el plan de evacuación local.

## Documentación

- `DESIGN.md`: sistema visual y reglas de interacción.
- `TESTING.md`: estrategia y comandos de verificación.
- `SUPPORT.md`: checklist operativo.
- `audit/`: evidencia de la auditoría previa.
- `specs/vulcania-confidence-redesign/`: requisitos, diseño, tareas y gates de
  esta implementación.

## Licencia

MIT
