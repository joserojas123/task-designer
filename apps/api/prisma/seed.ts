import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Example graph ported from the Claude Design "Task designer" export: five root
 * tasks covering the four statuses (some favorited), one with a child diagram,
 * plus a container-linking example. Ordered parent-before-child for the FK.
 */
const now = Date.now();

interface SeedTask {
  id: string;
  name: string;
  status: string;
  favorite: boolean;
  modifiedAt: number;
  parentId: string | null;
  seqNext: string[];
  x: number;
  y: number;
  collapsed: boolean;
}

const SEED: SeedTask[] = [
  { id: "t1", name: "Lanzar sitio web", status: "en_progreso", favorite: true, modifiedAt: now - 10 * 60000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "t2", name: "Revisar contrato de proveedor", status: "pendiente", favorite: false, modifiedAt: now - 2 * 3600000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "t3", name: "Actualizar documentación API", status: "bloqueada", favorite: false, modifiedAt: now - 1 * 86400000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "t4", name: "Planificar onboarding equipo", status: "completada", favorite: true, modifiedAt: now - 7 * 86400000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "t5", name: "Migrar base de datos", status: "en_progreso", favorite: false, modifiedAt: now - 14 * 86400000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "a1", name: "Diseñar landing", status: "completada", favorite: false, modifiedAt: now - 9 * 60000, parentId: "t1", seqNext: ["a2"], x: 60, y: 60, collapsed: false },
  { id: "a2", name: "Escribir copy", status: "en_progreso", favorite: false, modifiedAt: now - 8 * 60000, parentId: "t1", seqNext: ["a5"], x: 330, y: 60, collapsed: false },
  { id: "a3", name: "Revisar SEO", status: "en_progreso", favorite: false, modifiedAt: now - 7 * 60000, parentId: "t1", seqNext: [], x: 60, y: 190, collapsed: false },
  { id: "a4", name: "Optimizar imágenes", status: "en_progreso", favorite: false, modifiedAt: now - 6 * 60000, parentId: "a3", seqNext: [], x: 0, y: 0, collapsed: false },
  { id: "a5", name: "Publicar", status: "pendiente", favorite: false, modifiedAt: now - 5 * 60000, parentId: "t1", seqNext: [], x: 420, y: 210, collapsed: false },
  { id: "t6", name: "Ejemplos de enlaces entre contenedores", status: "en_progreso", favorite: false, modifiedAt: now - 3 * 60000, parentId: null, seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "b1", name: "Contenedor A", status: "en_progreso", favorite: false, modifiedAt: now, parentId: "t6", seqNext: [], x: 60, y: 60, collapsed: false },
  { id: "b1a", name: "A · primera", status: "en_progreso", favorite: false, modifiedAt: now, parentId: "b1", seqNext: ["b2a"], x: 0, y: 0, collapsed: false },
  { id: "b1b", name: "A · segunda", status: "pendiente", favorite: false, modifiedAt: now, parentId: "b1", seqNext: [], x: 0, y: 66, collapsed: false },
  { id: "b2", name: "Contenedor B", status: "pendiente", favorite: false, modifiedAt: now, parentId: "t6", seqNext: [], x: 460, y: 60, collapsed: false },
  { id: "b2a", name: "B · primera", status: "pendiente", favorite: false, modifiedAt: now, parentId: "b2", seqNext: [], x: 0, y: 0, collapsed: false },
  { id: "b2b", name: "B · segunda", status: "pendiente", favorite: false, modifiedAt: now, parentId: "b2", seqNext: ["b1b"], x: 0, y: 66, collapsed: false },
  { id: "b3", name: "Tarea suelta", status: "pendiente", favorite: false, modifiedAt: now, parentId: "t6", seqNext: ["b2b"], x: 60, y: 320, collapsed: false },
];

async function main() {
  await prisma.task.deleteMany({});
  for (const t of SEED) {
    await prisma.task.create({
      data: {
        id: t.id,
        name: t.name,
        status: t.status,
        favorite: t.favorite,
        modifiedAt: BigInt(t.modifiedAt),
        parentId: t.parentId,
        seqNext: t.seqNext,
        x: t.x,
        y: t.y,
        collapsed: t.collapsed,
      },
    });
  }
  console.log(`Seeded ${SEED.length} tasks.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
