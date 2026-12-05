import { prisma } from "@/lib/prisma";
import { serializeItem, serializeItemWithUsage } from "@/lib/serialize";
import {
  ITEM_CATEGORIES,
  parseItemCategory,
  validateItemInput,
  type ItemCategoryValue,
} from "@/lib/validation";

const CATEGORY_MESSAGE = `Category must be one of ${ITEM_CATEGORIES.join(", ")}`;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const categoryParam = searchParams.get("category");
    let category: ItemCategoryValue | undefined;
    if (categoryParam !== null) {
      const parsed = parseItemCategory(categoryParam);
      if (!parsed) {
        return Response.json({ error: CATEGORY_MESSAGE }, { status: 400 });
      }
      category = parsed;
    }

    const q = searchParams.get("q")?.trim() ?? "";

    const items = await prisma.item.findMany({
      where: {
        ...(category ? { category } : {}),
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: {
        events: { include: { event: { include: { wedding: true } } } },
      },
    });

    return Response.json({ items: items.map(serializeItemWithUsage) });
  } catch (error) {
    console.error("GET /api/items failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const result = validateItemInput(body);
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }

    const item = await prisma.item.create({ data: result.data });
    return Response.json({ item: serializeItem(item) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/items failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
