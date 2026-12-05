import { prisma } from "@/lib/prisma";
import { serializeEvent, sortEventsByDateTime } from "@/lib/serialize";
import { validateEventInput } from "@/lib/validation";

type RouteParams = { params: Promise<{ weddingId: string }> };

function weddingNotFound() {
  return Response.json({ error: "Wedding not found" }, { status: 404 });
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { weddingId } = await params;
    const wedding = await prisma.wedding.findUnique({
      where: { id: weddingId },
      include: { events: true },
    });
    if (!wedding) return weddingNotFound();

    const events = sortEventsByDateTime(wedding.events);
    return Response.json({ events: events.map(serializeEvent) });
  } catch (error) {
    console.error("GET /api/weddings/[weddingId]/events failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { weddingId } = await params;
    const wedding = await prisma.wedding.findUnique({
      where: { id: weddingId },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!wedding) return weddingNotFound();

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
      weddingRange: { startDate: wedding.startDate, endDate: wedding.endDate },
    });
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }

    const event = await prisma.event.create({
      data: { ...result.data, weddingId },
    });
    return Response.json({ event: serializeEvent(event) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/weddings/[weddingId]/events failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
