import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/dates";
import { serializeEvent, serializeItem } from "@/lib/serialize";
import { validateEventInput } from "@/lib/validation";

type RouteParams = { params: Promise<{ eventId: string }> };

function eventNotFound() {
  return Response.json({ error: "Event not found" }, { status: 404 });
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { eventId } = await params;
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        wedding: true,
        items: { include: { item: true }, orderBy: { item: { name: "asc" } } },
      },
    });
    if (!event) return eventNotFound();

    const { wedding, items, ...eventData } = event;
    return Response.json({
      event: serializeEvent(eventData),
      wedding: {
        id: wedding.id,
        coupleNames: wedding.coupleNames,
        circle: wedding.circle,
        startDate: formatDate(wedding.startDate),
        endDate: formatDate(wedding.endDate),
      },
      items: items.map((link) => serializeItem(link.item)),
    });
  } catch (error) {
    console.error("GET /api/events/[eventId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { eventId } = await params;
    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        wedding: { select: { startDate: true, endDate: true } },
      },
    });
    if (!existing) return eventNotFound();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const result = validateEventInput(body, {
      partial: true,
      weddingRange: {
        startDate: existing.wedding.startDate,
        endDate: existing.wedding.endDate,
      },
    });
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }
    if (Object.keys(result.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }

    const event = await prisma.event.update({
      where: { id: eventId },
      data: result.data,
    });
    return Response.json({ event: serializeEvent(event) });
  } catch (error) {
    console.error("PATCH /api/events/[eventId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { eventId } = await params;
    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true },
    });
    if (!existing) return eventNotFound();

    // Item links cascade (schema); the items themselves survive.
    await prisma.event.delete({ where: { id: eventId } });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("DELETE /api/events/[eventId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
