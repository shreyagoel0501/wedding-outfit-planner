import { prisma } from "@/lib/prisma";
import {
  serializeEventWithItems,
  serializeWedding,
  sortEventsByDateTime,
} from "@/lib/serialize";
import { validateWeddingInput } from "@/lib/validation";

type RouteParams = { params: Promise<{ weddingId: string }> };

function weddingNotFound() {
  return Response.json({ error: "Wedding not found" }, { status: 404 });
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { weddingId } = await params;
    const wedding = await prisma.wedding.findUnique({
      where: { id: weddingId },
      include: {
        events: { include: { items: { include: { item: true } } } },
      },
    });
    if (!wedding) return weddingNotFound();

    const events = sortEventsByDateTime(wedding.events);
    return Response.json({
      wedding: serializeWedding(wedding),
      events: events.map(serializeEventWithItems),
    });
  } catch (error) {
    console.error("GET /api/weddings/[weddingId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { weddingId } = await params;
    const existing = await prisma.wedding.findUnique({
      where: { id: weddingId },
    });
    if (!existing) return weddingNotFound();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const result = validateWeddingInput(body, {
      partial: true,
      current: { startDate: existing.startDate, endDate: existing.endDate },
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

    if (result.data.startDate || result.data.endDate) {
      const startDate = result.data.startDate ?? existing.startDate;
      const endDate = result.data.endDate ?? existing.endDate;
      const outsideCount = await prisma.event.count({
        where: {
          weddingId,
          OR: [{ date: { lt: startDate } }, { date: { gt: endDate } }],
        },
      });
      if (outsideCount > 0) {
        const message =
          outsideCount === 1
            ? "1 event would be outside the new date range. Reschedule or remove it first."
            : `${outsideCount} events would be outside the new date range. Reschedule or remove them first.`;
        return Response.json({ error: message }, { status: 400 });
      }
    }

    const wedding = await prisma.wedding.update({
      where: { id: weddingId },
      data: result.data,
    });
    return Response.json({ wedding: serializeWedding(wedding) });
  } catch (error) {
    console.error("PATCH /api/weddings/[weddingId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { weddingId } = await params;
    const existing = await prisma.wedding.findUnique({
      where: { id: weddingId },
      select: { id: true },
    });
    if (!existing) return weddingNotFound();

    // Events and their item links cascade (schema); items survive.
    await prisma.wedding.delete({ where: { id: weddingId } });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("DELETE /api/weddings/[weddingId] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
