# Task designer

Editor visual de tareas construido sobre un único concepto: la **tarea**. No hay
proyectos, épicas ni subtareas — todo lo que se ve es una tarea, y las tareas se
relacionan solo de dos formas:

- **Composición (anidado)** — una tarea puede contener otras. Árbol: una tarea
  tiene como máximo un padre.
- **Secuencia (serie)** — una tarea puede preceder a otra con una flecha, en
  cualquier nivel del árbol.

El modelo es autosimilar: una tarea sin padre es simplemente una tarea de nivel
raíz. La implementación reconstruye fielmente el export de Claude Design
(`Task designer`) sobre el stack de referencia de _famrize_.

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend (`apps/web`) | Next.js 14 (App Router) · React 18 · TypeScript · Tailwind |
| Backend (`apps/api`) | NestJS 11 · Prisma 6 · PostgreSQL · validación con zod |
| Compartido (`packages/shared`) | Tipos, enum de estado (`STATUS_META`) y esquemas zod |
| Monorepo | pnpm workspaces · Turborepo |

## Estructura

```
apps/
  web/     — Next.js. La lógica del lienzo vive en src/lib/engine.ts
  api/     — NestJS + Prisma. Un único modelo: Task
packages/
  shared/  — Task, TaskStatus, STATUS_META, esquemas zod
docker-compose.dev.yml — PostgreSQL local
vercel.json            — despliegue del frontend
```

## Requisitos

- Node ≥ 20 · pnpm ≥ 9
- Docker (solo para el backend con base de datos)

## Puesta en marcha

```bash
pnpm install
```

### Opción A — solo frontend (rápido)

El frontend funciona **sin backend**: las tareas se guardan en `localStorage`.
No definas `NEXT_PUBLIC_API_URL`.

```bash
pnpm --filter @task-designer/web dev
# http://localhost:3000
```

### Opción B — full-stack (con persistencia en PostgreSQL)

```bash
# 1. Levanta la base de datos
pnpm db:up

# 2. Aplica migraciones + carga datos de ejemplo
pnpm --filter @task-designer/api db:deploy
pnpm --filter @task-designer/api db:seed

# 3. Configura el frontend para hablar con la API
cp apps/web/.env.example apps/web/.env.local   # deja NEXT_PUBLIC_API_URL=http://localhost:4000/api
cp apps/api/.env.example apps/api/.env          # ya viene apuntando al Postgres local

# 4. Arranca api + web en paralelo
pnpm dev
# web → http://localhost:3000 · api → http://localhost:4000/api
```

La API expone:

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/tasks` | Todo el grafo de tareas |
| `PUT` | `/api/tasks` | Reemplaza el grafo completo (sync del lienzo) |
| `POST` | `/api/tasks` | Crea una tarea |
| `DELETE` | `/api/tasks/:id` | Elimina una tarea (y sus anidadas, en cascada) |
| `GET` | `/api/health` | Healthcheck |

## Scripts útiles

| Comando | Efecto |
|---------|--------|
| `pnpm dev` | api + web en paralelo (Turborepo) |
| `pnpm build` | build de todo el monorepo |
| `pnpm db:up` / `pnpm db:down` | PostgreSQL local |
| `pnpm --filter @task-designer/api db:studio` | Prisma Studio |
| `pnpm --filter @task-designer/api db:reset` | recrea la DB + seed |

## Despliegue en Vercel

El frontend es un proyecto Next.js dentro del monorepo. `vercel.json` ya define
el build filtrado por Turborepo.

1. Importa el repo en Vercel. Framework: **Next.js** (autodetectado).
2. **Root Directory:** deja la raíz del repo (`vercel.json` apunta a `apps/web`).
3. Variables de entorno (opcional): define `NEXT_PUBLIC_API_URL` con la URL
   pública de tu API si quieres persistencia en servidor. Si no la defines, la
   app corre en modo local (`localStorage`) — perfectamente desplegable así.
4. Deploy.

> El backend (`apps/api`) es un servicio NestJS con estado (PostgreSQL); no se
> despliega en Vercel. La configuración de infraestructura cloud queda pendiente
> a propósito.
