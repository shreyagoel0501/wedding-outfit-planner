import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import {
  serializeItem,
  serializeItemWithUsage,
  sortEventsByDateTime,
} from "@/lib/serialize";
import { validateItemInput } from "@/lib/validation";

type RouteParams = { params: Promise<{ itemId: string }> };

function itemNotFound() {
  return Response.json({ error: "Item not found" }, { status: 404 });
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { itemId } = await params;
    const item = await prisma.item.findUnique({
      where: { id: itemId },
      include: {
        events: { include: { event: { include: { wedding: true } } } },
      },
    });
    if (!item) return itemNotFound();

    return Response.json({ item: serializeItemWithUsage(item) });
  } catch (error) {
    console.error("GET /api/items/[itemId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { itemId } = await params;
    const existing = await prisma.item.findUnique({ where: { id: itemId } });
    if (!existing) return itemNotFound();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const result = validateItemInput(body, { partial: true });
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }
    if (Object.keys(result.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }

    // The category defines the look-builder slot rules, so it can't change
    // while events still use the item.
    const nextCategory = result.data.category;
    if (nextCategory !== undefined && nextCategory !== existing.category) {
      const usageCount = await prisma.eventItem.count({ where: { itemId } });
      if (usageCount > 0) {
        const message =
          usageCount === 1
            ? "This item is in 1 look. Remove it from that look before changing its category."
            : `This item is in ${usageCount} looks. Remove it from them before changing its category.`;
        return Response.json({ error: message }, { status: 409 });
      }
    }

    const item = await prisma.item.update({
      where: { id: itemId },
      data: result.data,
    });
    return Response.json({ item: serializeItem(item) });
  } catch (error) {
    console.error("PATCH /api/items/[itemId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { itemId } = await params;
    const existing = await prisma.item.findUnique({
      where: { id: itemId },
      include: {
        events: { include: { event: { include: { wedding: true } } } },
      },
    });
    if (!existing) return itemNotFound();

    if (existing.events.length > 0) {
      // Name the earliest event and count the rest, e.g. "Worn at Priya &
      // Arjun's Wedding Ceremony and 1 more event."
      const [first] = sortEventsByDateTime(
        existing.events.map((link) => link.event),
      );
      const rest = existing.events.length - 1;
      const where = `Worn at ${first.wedding.coupleNames}'s ${first.name}`;
      const message =
        rest === 0
          ? `${where}. Remove it from that look first.`
          : `${where} and ${rest} more event${rest === 1 ? "" : "s"}. Remove it from those looks first.`;
      return Response.json({ error: message }, { status: 409 });
    }

    await prisma.item.delete({ where: { id: itemId } });
    return new Response(null, { status: 204 });
  } catch (error) {
    // Safety net: the schema's Restrict foreign key (P2003) if a look was
    // added between the pre-check above and the delete.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return Response.json(
        {
          error:
            "This item is used at one or more events. Remove it from those looks first.",
        },
        { status: 409 },
      );
    }
    console.error("DELETE /api/items/[itemId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
