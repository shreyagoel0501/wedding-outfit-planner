import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ eventId: string; itemId: string }> };

export async function DELETE(
  _request: Request,
  { params }: RouteParams,
) {
  try {
    const { eventId, itemId } = await params;
    // The link can only exist when both the event and the item exist, so a
    // miss here covers all three 404 cases.
    const link = await prisma.eventItem.findUnique({
      where: { eventId_itemId: { eventId, itemId } },
      select: { eventId: true },
    });
    if (!link) {
      return Response.json(
        { error: "This item is not in this look." },
        { status: 404 },
      );
    }

    await prisma.eventItem.delete({
      where: { eventId_itemId: { eventId, itemId } },
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(
      "DELETE /api/events/[eventId]/items/[itemId] failed:",
      error,
    );
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
