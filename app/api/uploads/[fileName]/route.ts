import {
  isValidPhotoFileName,
  photoContentType,
  photoPath,
} from "@/lib/uploads";
import { readFile } from "fs/promises";

type RouteParams = { params: Promise<{ fileName: string }> };

// Names never change once saved, so photos cache aggressively.
const CACHE_CONTROL = "public, max-age=31536000, immutable";

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { fileName } = await params;
    if (!isValidPhotoFileName(fileName)) {
      return new Response(null, { status: 404 });
    }

    let bytes: Buffer;
    try {
      bytes = await readFile(photoPath(fileName));
    } catch {
      return new Response(null, { status: 404 });
    }

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": photoContentType(fileName),
        "Cache-Control": CACHE_CONTROL,
        "Content-Length": String(bytes.length),
      },
    });
  } catch (error) {
    console.error("GET /api/uploads/[fileName] failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
