import { NextResponse } from "next/server";
import { ApiError, toErrorResponse } from "@/server/http";
import { listReviews, saveReview } from "@/server/reviews";
import { getSession } from "@/server/session";

type Context = { params: Promise<{ slug: string }> };

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export async function GET(_request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const session = await getSession();
    const userId = session?.role === "CLIENT" ? session.sub : null;
    return NextResponse.json(await listReviews(slug, userId));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session || session.role !== "CLIENT") {
      throw new ApiError(401, "Entra con una cuenta de cliente para valorar", "UNAUTHORIZED");
    }
    const { slug } = await context.params;
    const form = await request.formData();
    const stars = Number(form.get("stars"));
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      throw new ApiError(400, "Elige de 1 a 5 estrellas", "VALIDATION");
    }
    const commentRaw = String(form.get("comment") ?? "").trim();
    if (commentRaw.length > 800) throw new ApiError(400, "El comentario es demasiado largo", "VALIDATION");
    const keep = form
      .getAll("keep")
      .filter((value): value is string => typeof value === "string" && /^[a-z0-9]{8,40}$/.test(value));
    const images = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
    if (keep.length + images.length > 3) throw new ApiError(400, "Como máximo 3 fotos por valoración", "TOO_MANY_IMAGES");
    const files: Buffer[] = [];
    for (const image of images) {
      if (image.size > MAX_IMAGE_BYTES) throw new ApiError(400, "Cada foto puede pesar como máximo 8 MB", "IMAGE_TOO_LARGE");
      files.push(Buffer.from(await image.arrayBuffer()));
    }
    const comment = commentRaw.length > 0 ? commentRaw : null;
    return NextResponse.json(await saveReview(slug, session.sub, { stars, comment, keep, files }));
  } catch (error) {
    return toErrorResponse(error);
  }
}
