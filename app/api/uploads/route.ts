import {
  MAX_PHOTO_BYTES,
  UPLOADS_DIR,
  detectPhotoExtension,
} from "@/lib/uploads";
import { randomUUID } from "crypto";
import { writeFile } from "fs/promises";
import path from "path";

const TYPE_MESSAGE = "Photo must be a JPG, PNG or WebP image";
const SIZE_MESSAGE = "Photo must be 5 MB or smaller";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return Response.json(
        { error: "Request must be multipart form data with a file field" },
        { status: 400 },
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json(
        { error: "Request must be multipart form data with a file field" },
        { status: 400 },
      );
    }

    const file = formData.get("file");
    if (file === null || typeof file === "string") {
      return Response.json(
        { error: "Request must include a file in the file field" },
        { status: 400 },
      );
    }

    // Size first: reading bytes of a huge file is wasted work.
    if (file.size > MAX_PHOTO_BYTES) {
      return Response.json({ error: SIZE_MESSAGE }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > MAX_PHOTO_BYTES) {
      return Response.json({ error: SIZE_MESSAGE }, { status: 400 });
    }

    const extension = detectPhotoExtension(bytes);
    if (extension === null) {
      return Response.json({ error: TYPE_MESSAGE }, { status: 400 });
    }

    const photoFileName = `${randomUUID()}.${extension}`;
    await writeFile(
      path.join(/* turbopackIgnore: true */ UPLOADS_DIR, photoFileName),
      bytes,
    );

    return Response.json({ photoFileName }, { status: 201 });
  } catch (error) {
    console.error("POST /api/uploads failed:", error);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
