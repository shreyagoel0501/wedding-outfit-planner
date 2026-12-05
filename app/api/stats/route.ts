import { prisma } from "@/lib/prisma";
import { serializeStatItem } from "@/lib/serialize";

export async function GET() {
  try {
    // plannedWears = the number of events an item is linked to (past and
    // future both count), counted in one grouped query on EventItem.
    const wearCounts = await prisma.eventItem.groupBy({
      by: ["itemId"],
      _count: { itemId: true },
    });
    const wearsByItem = new Map(
      wearCounts.map((count) => [count.itemId, count._count.itemId]),
    );

    const items = await prisma.item.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });

    type StatItem = ReturnType<typeof serializeStatItem>;

    const costPerWear: Array<StatItem & { costPerWear: number }> = [];
    const worn: StatItem[] = [];
    const neverWorn: StatItem[] = [];
    for (const item of items) {
      const plannedWears = wearsByItem.get(item.id) ?? 0;
      if (plannedWears === 0) {
        neverWorn.push(serializeStatItem(item, plannedWears));
        continue;
      }
      worn.push(serializeStatItem(item, plannedWears));
      if (item.cost !== null) {
        costPerWear.push({
          ...serializeStatItem(item, plannedWears),
          costPerWear: Number((Number(item.cost) / plannedWears).toFixed(2)),
        });
      }
    }

    costPerWear.sort((a, b) => {
      if (a.costPerWear !== b.costPerWear) {
        return a.costPerWear - b.costPerWear;
      }
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });

    const mostWorn = worn
      .sort((a, b) => {
        if (a.plannedWears !== b.plannedWears) {
          return b.plannedWears - a.plannedWears;
        }
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      })
      .slice(0, 5);

    return Response.json({ costPerWear, mostWorn, neverWorn });
  } catch (error) {
    console.error("GET /api/stats failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
