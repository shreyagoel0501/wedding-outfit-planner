import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { normalizeCircle } from "@/lib/circle";
import { formatDate } from "@/lib/dates";
import { serializeItem, sortEventsByDateTime } from "@/lib/serialize";
import { validateEventItemInput } from "@/lib/validation";

type RouteParams = { params: Promise<{ eventId: string }> };

const DUPLICATE_MESSAGE = "This item is already in this look.";

function eventNotFound() {
  return Response.json({ error: "Event not found" }, { status: 404 });
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { eventId } = await params;
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        wedding: { select: { id: true, coupleNames: true, circle: true } },
      },
    });
    if (!event) return eventNotFound();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const result = validateEventItemInput(body);
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }
    const { itemId } = result.data;
    const confirm = result.data.confirm === true;

    const item = await prisma.item.findUnique({ where: { id: itemId } });
    if (!item) {
      return Response.json({ error: "Item not found" }, { status: 404 });
    }

    // Duplicate pre-check (the composite PK also enforces this; P2002 is
    // caught below as a safety net against races).
    const existingLink = await prisma.eventItem.findUnique({
      where: { eventId_itemId: { eventId, itemId } },
      select: { eventId: true },
    });
    if (existingLink) {
      return Response.json({ error: DUPLICATE_MESSAGE }, { status: 409 });
    }

    // Outfit slot: only one OUTFIT item per event, no swapping.
    if (item.category === "OUTFIT") {
      const currentOutfit = await prisma.eventItem.findFirst({
        where: { eventId, item: { category: "OUTFIT" } },
        include: { item: { select: { name: true } } },
      });
      if (currentOutfit) {
        return Response.json(
          {
            error: `This event already has an outfit (${currentOutfit.item.name}). Remove it first.`,
          },
          { status: 409 },
        );
      }

      // Repeat check: the same outfit on other events in front of the same
      // circle (normalized). Accessories never reach this step.
      const normalizedCircle = normalizeCircle(event.wedding.circle);
      const wornLinks = await prisma.eventItem.findMany({
        where: { itemId, eventId: { not: eventId } },
        include: { event: { include: { wedding: true } } },
      });
      const conflictEvents = sortEventsByDateTime(
        wornLinks
          .map((link) => link.event)
          .filter(
            (wornEvent) =>
              normalizeCircle(wornEvent.wedding.circle) === normalizedCircle,
          ),
      );
      if (conflictEvents.length > 0 && !confirm) {
        const [first, ...rest] = conflictEvents;
        const at = `${first.wedding.coupleNames}'s ${first.name}`;
        const message =
          rest.length === 0
            ? `You already wore this at ${at} with the same circle.`
            : `You already wore this at ${at} and ${rest.length} more event${rest.length === 1 ? "" : "s"} with the same circle.`;
        return Response.json({
          warning: true,
          message,
          conflicts: conflictEvents.map((wornEvent) => ({
            eventId: wornEvent.id,
            eventName: wornEvent.name,
            date: formatDate(wornEvent.date),
            coupleNames: wornEvent.wedding.coupleNames,
            circle: wornEvent.wedding.circle,
          })),
        });
      }
    }

    try {
      const eventItem = await prisma.eventItem.create({
        data: { eventId, itemId },
        include: { item: true },
      });
      return Response.json(
        {
          eventItem: {
            eventId: eventItem.eventId,
            itemId: eventItem.itemId,
            item: serializeItem(eventItem.item),
          },
        },
        { status: 201 },
      );
    } catch (error) {
      // Safety net: the composite PK (P2002) if the link was added between
      // the pre-check above and the create.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return Response.json({ error: DUPLICATE_MESSAGE }, { status: 409 });
      }
      throw error;
    }
  } catch (error) {
    console.error("POST /api/events/[eventId]/items failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
