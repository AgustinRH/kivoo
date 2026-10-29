import { NextResponse } from "next/server";
import { ApiError, toErrorResponse } from "@/server/http";
import { toggleReviewLike } from "@/server/reviews";
import { getSession } from "@/server/session";

type Context = { params: Promise<{ slug: string; reviewId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session || session.role !== "CLIENT") {
      throw new ApiError(401, "Entra con una cuenta de cliente para dar me gusta", "UNAUTHORIZED");
    }
    const { slug, reviewId } = await context.params;
    return NextResponse.json(await toggleReviewLike(slug, reviewId, session.sub));
  } catch (error) {
    return toErrorResponse(error);
  }
}
