import { Injectable, NotFoundException } from "@nestjs/common";
import type { Task as TaskDto, TaskInput } from "@task-designer/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { Task as PrismaTask } from "@prisma/client";

/** Maps a Prisma row (BigInt modifiedAt) to the shared JSON-friendly Task. */
function toDto(row: PrismaTask): TaskDto {
  return {
    id: row.id,
    name: row.name,
    status: row.status as TaskDto["status"],
    favorite: row.favorite,
    modifiedAt: Number(row.modifiedAt),
    parentId: row.parentId,
    seqNext: row.seqNext,
    x: row.x,
    y: row.y,
    collapsed: row.collapsed,
    minW: row.minW,
    minH: row.minH,
    nameHtml: row.nameHtml,
  };
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<TaskDto[]> {
    const rows = await this.prisma.task.findMany({
      orderBy: { modifiedAt: "desc" },
    });
    return rows.map(toDto);
  }

  async findOne(id: string): Promise<TaskDto> {
    const row = await this.prisma.task.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Task ${id} not found`);
    return toDto(row);
  }

  /**
   * Replaces the entire task graph with the provided set. The editor mutates the
   * whole graph locally (nesting, sequencing, layout) and syncs it wholesale, so
   * a transactional replace keeps the server a faithful mirror of the canvas.
   * Parents are written before children to satisfy the self-relation FK.
   */
  async sync(tasks: TaskInput[]): Promise<TaskDto[]> {
    const ordered = orderByDepth(tasks);

    await this.prisma.$transaction([
      this.prisma.task.deleteMany({}),
      ...ordered.map((t) =>
        this.prisma.task.create({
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
            minW: t.minW ?? null,
            minH: t.minH ?? null,
            nameHtml: t.nameHtml ?? null,
          },
        }),
      ),
    ]);

    return this.findAll();
  }

  async create(input: TaskInput): Promise<TaskDto> {
    const row = await this.prisma.task.create({
      data: {
        id: input.id,
        name: input.name,
        status: input.status,
        favorite: input.favorite,
        modifiedAt: BigInt(input.modifiedAt),
        parentId: input.parentId,
        seqNext: input.seqNext,
        x: input.x,
        y: input.y,
        collapsed: input.collapsed,
        minW: input.minW ?? null,
        minH: input.minH ?? null,
        nameHtml: input.nameHtml ?? null,
      },
    });
    return toDto(row);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.task.delete({ where: { id } });
  }
}

/** Roots first, then children — so FK-referenced parents always exist on insert. */
function orderByDepth(tasks: TaskInput[]): TaskInput[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const depth = (t: TaskInput): number => {
    let d = 0;
    let cur: TaskInput | undefined = t;
    const seen = new Set<string>();
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
      d += 1;
    }
    return d;
  };
  return [...tasks].sort((a, b) => depth(a) - depth(b));
}
