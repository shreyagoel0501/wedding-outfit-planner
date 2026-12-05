import { prisma } from "@/lib/prisma";
import { serializeWedding } from "@/lib/serialize";
import { validateWeddingInput } from "@/lib/validation";

export async function GET() {
  try {
    const weddings = await prisma.wedding.findMany({
      orderBy: { startDate: "asc" },
      include: { _count: { select: { events: true } } },
    });
    return Response.json({ weddings: weddings.map(serializeWedding) });
  } catch (error) {
    console.error("GET /api/weddings failed:", error);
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

    const result = validateWeddingInput(body);
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed", fields: result.errors },
        { status: 400 },
      );
    }

    const wedding = await prisma.wedding.create({ data: result.data });
    return Response.json({ wedding: serializeWedding(wedding) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/weddings failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
