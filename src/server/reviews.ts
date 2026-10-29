import { ApiError } from "@/server/http";
import { normalizeReviewImage, removeReviewImage, writeReviewImage } from "@/server/review-images";
import { db, prisma } from "@/server/prisma";

export type RatingSummary = { average: number; count: number };

export type ReviewCard = {
  id: string;
  author: string;
  stars: number;
  comment: string | null;
  createdAt: string;
  likeCount: number;
  liked: boolean;
  own: boolean;
  images: { id: string; url: string }[];
};

export type ReviewMine = {
  stars: number;
  comment: string | null;
  images: { id: string }[];
};

const IMAGE_URL = (id: string) => `/api/review-images/${id}`;

export async function ratingSummaries(tenantIds: string[]): Promise<Map<string, RatingSummary>> {
  if (tenantIds.length === 0) return new Map();
  const rows = await db(() =>
    prisma.review.groupBy({
      by: ["tenantId"],
      where: { tenantId: { in: tenantIds } },
      _avg: { stars: true },
      _count: { _all: true },
    }),
  );
  return new Map(
    rows.map((row) => [
      row.tenantId,
      { average: row._avg.stars ?? 0, count: row._count._all },
    ]),
  );
}

export async function ratingSummary(tenantId: string): Promise<RatingSummary> {
  const summaries = await ratingSummaries([tenantId]);
  return summaries.get(tenantId) ?? { average: 0, count: 0 };
}

async function tenantIdBySlug(slug: string): Promise<string> {
  const tenant = await db(() => prisma.tenant.findUnique({ where: { slug }, select: { id: true } }));
  if (!tenant) throw new ApiError(404, "No existe ese local", "NOT_FOUND");
  return tenant.id;
}

export async function listReviews(slug: string, userId: string | null) {
  const tenantId = await tenantIdBySlug(slug);
  const [summary, rows, mineRow] = await db(() =>
    Promise.all([
      ratingSummary(tenantId),
      prisma.review.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          userId: true,
          stars: true,
          comment: true,
          createdAt: true,
          user: { select: { name: true } },
          images: { orderBy: { position: "asc" }, select: { id: true } },
          likes: { where: { userId: userId ?? "" }, select: { id: true } },
          _count: { select: { likes: true } },
        },
      }),
      userId
        ? prisma.review.findUnique({
            where: { tenantId_userId: { tenantId, userId } },
            select: {
              stars: true,
              comment: true,
              images: { orderBy: { position: "asc" }, select: { id: true } },
            },
          })
        : Promise.resolve(null),
    ]),
  );

  const reviews: ReviewCard[] = rows.map((row) => ({
    id: row.id,
    author: row.user.name,
    stars: row.stars,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
    likeCount: row._count.likes,
    liked: Array.isArray(row.likes) && row.likes.length > 0,
    own: userId !== null && row.userId === userId,
    images: row.images.map((image) => ({ id: image.id, url: IMAGE_URL(image.id) })),
  }));

  const mine: ReviewMine | null = mineRow
    ? { stars: mineRow.stars, comment: mineRow.comment, images: mineRow.images }
    : null;

  return { ...summary, mine, reviews };
}

export async function saveReview(
  slug: string,
  userId: string,
  input: { stars: number; comment: string | null; keep: string[]; files: Buffer[] },
) {
  if (input.keep.length + input.files.length > 3) {
    throw new ApiError(400, "Como máximo 3 fotos por valoración", "TOO_MANY_IMAGES");
  }
  const prepared: Buffer[] = [];
  for (const file of input.files) {
    prepared.push(await normalizeReviewImage(file));
  }
  const tenantId = await tenantIdBySlug(slug);
  const removedIds = await db(async () => {
    const review = await prisma.review.upsert({
      where: { tenantId_userId: { tenantId, userId } },
      create: { tenantId, userId, stars: input.stars, comment: input.comment },
      update: { stars: input.stars, comment: input.comment },
      select: { id: true, images: { select: { id: true, position: true }, orderBy: { position: "asc" } } },
    });
    const owned = new Set(review.images.map((image) => image.id));
    const keep = input.keep.filter((id) => owned.has(id));
    const drop = review.images.filter((image) => !keep.includes(image.id)).map((image) => image.id);
    if (drop.length > 0) {
      await prisma.reviewImage.deleteMany({ where: { id: { in: drop } } });
    }
    for (let index = 0; index < keep.length; index += 1) {
      await prisma.reviewImage.update({ where: { id: keep[index] }, data: { position: 100 + index } });
    }
    for (let index = 0; index < keep.length; index += 1) {
      await prisma.reviewImage.update({ where: { id: keep[index] }, data: { position: index } });
    }
    for (let index = 0; index < prepared.length; index += 1) {
      const image = await prisma.reviewImage.create({
        data: { reviewId: review.id, position: keep.length + index },
        select: { id: true },
      });
      try {
        await writeReviewImage(image.id, prepared[index]);
      } catch (error) {
        await prisma.reviewImage.delete({ where: { id: image.id } });
        throw error;
      }
    }
    return drop;
  });
  await Promise.all(removedIds.map((id) => removeReviewImage(id)));
  return listReviews(slug, userId);
}

export async function toggleReviewLike(slug: string, reviewId: string, userId: string) {
  const tenantId = await tenantIdBySlug(slug);
  const review = await db(() =>
    prisma.review.findFirst({ where: { id: reviewId, tenantId }, select: { id: true, userId: true } }),
  );
  if (!review) throw new ApiError(404, "No existe esa valoración", "NOT_FOUND");
  if (review.userId === userId) {
    throw new ApiError(400, "No puedes dar me gusta a tu propia valoración", "OWN_REVIEW");
  }
  const existing = await db(() =>
    prisma.reviewLike.findUnique({ where: { reviewId_userId: { reviewId: review.id, userId } }, select: { id: true } }),
  );
  if (existing) {
    await db(() => prisma.reviewLike.delete({ where: { id: existing.id } }));
  } else {
    await db(() => prisma.reviewLike.create({ data: { reviewId: review.id, userId } }));
  }
  const likeCount = await db(() => prisma.reviewLike.count({ where: { reviewId: review.id } }));
  return { likeCount, liked: !existing };
}
