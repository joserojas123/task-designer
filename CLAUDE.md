# Task designer — Claude Context

## Qué es

Editor visual de tareas. **Una sola entidad: `Task`.** Todo en pantalla es una
tarea; se relacionan solo por **composición** (`parentId`, árbol) y **secuencia**
(`seqNext`, flechas). Una tarea sin padre es solo una tarea raíz — el modelo es
autosimilar y los mismos controles aplican a todo nivel.

Reconstrucción fiel del export de Claude Design (`x-dc`) sobre el stack de
_famrize_ (Next.js + NestJS/Prisma + paquete shared en monorepo pnpm/Turbo).

## Stack y layout

- `apps/web` — Next.js 14 App Router, todo cliente. La UI es minimalista y usa
  **estilos inline con valores px exactos** (fidelidad con el diseño), no clases.
- `apps/api` — NestJS 11 + Prisma 6 + PostgreSQL. Un módulo: `tasks`.
- `packages/shared` — `Task`, `TaskStatus`, `STATUS_META`, esquemas zod. Fuente
  única de verdad para web y api. Se transpila desde fuente (transpilePackages).

## Frontend — piezas clave

- `src/lib/engine.ts` — **el corazón**. Clase `TaskGraph` construida sobre el
  array de tareas: layout recursivo, tamaños, resolución de estado, routing de
  flechas (bézier con esquiva de obstáculos), reglas de enlace. Port fiel y puro
  del script del export. **Cámbialo aquí si cambia la geometría/lógica.**
- `src/hooks/useTaskDesigner.ts` — port de la clase `Component` del export a un
  hook. Mantiene el estado y todos los handlers (drag, anidado, secuencia,
  zoom/pan, undo/redo, edición de nombre con enlaces, persistencia debounced).
  Usa un `stateRef` para lecturas síncronas estilo `this.state`.
- `src/components/` — `TaskDesigner` (shell + overlays), `HomeScreen`,
  `EditorScreen`, `CanvasNode`, `icons`.
- `src/lib/api.ts` — carga/guarda el grafo. Sin `NEXT_PUBLIC_API_URL` ⇒ modo
  local (`localStorage`). Con ella ⇒ API + cache local.

## Reglas del modelo (derivadas, no almacenadas)

- **Estado efectivo**: si alguna predecesora (por `seqNext`) no está
  `completada`, la tarea se muestra `bloqueada`. Si no está bloqueada y
  alguna hija está `en_progreso`, la tarea contenedora también se muestra
  `en_progreso` (aunque su propio estado guardado diga otra cosa) y, mientras
  eso pase, no se puede cambiar su estado manualmente (`setStatus` lo
  rechaza; el menú contextual simplemente no muestra la sección de estado,
  sin explicar por qué). Ver `statusResolver()`.
- **Completar**: solo si todas las descendientes están completas (`canComplete`).
- **Enlazar** (`canLink`): no con un ancestro, ni con una descendiente, ni
  cerrando un ciclo.
- **Progreso** de una tarjeta = % de hijas directas completadas.
- Estados: `pendiente` (gris) · `en_progreso` (azul) · `bloqueada` (rojo) ·
  `completada` (verde). El color solo aparece en el punto de estado.

## Backend

- Modelo `Task` en `prisma/schema.prisma`. `modifiedAt` es `BigInt` en DB y se
  convierte a `number` en `tasks.service.ts` (`toDto`).
- `PUT /api/tasks` reemplaza el grafo completo en una transacción, insertando
  padres antes que hijos (FK self-relation con `onDelete: Cascade`).
- Validación con `ZodValidationPipe` + esquemas de `@task-designer/shared`.
- Migración inicial en `prisma/migrations/`. Sin seed: el grafo arranca vacío.

## Despliegue

- **Local**: `pnpm db:up` → `db:deploy` → `pnpm dev`. Siempre con persistencia
  en PostgreSQL (no hay modo "solo frontend" documentado).
- **Vercel**: solo `apps/web` (`vercel.json` filtra el build por Turbo). Corre
  sin backend si no defines `NEXT_PUBLIC_API_URL`.
- **Cloud del backend**: pendiente a propósito (no implementado aún).

## Al trabajar aquí

- Mantén sentence case en etiquetas/botones; nada de Title Case ni mayúsculas.
- La lógica de lienzo pertenece a `engine.ts` (puro) + `useTaskDesigner.ts`
  (estado). Los componentes solo pintan view-models.
- El texto de UI está en español, igual que el export.
