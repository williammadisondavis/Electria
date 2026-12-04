import { auth } from "@/auth";
import { toPublicUser } from "@/lib/api-contract";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to view your account.", 401);
  const [user, reviewSummary, reviews] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        fullName: true,
        role: true,
        homeCity: true,
        phone: true,
        createdAt: true,
        accountStatus: true,
      },
    }),
    db.review.aggregate({
      where: { revieweeId: session.user.id },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    db.review.findMany({
      where: { revieweeId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        rating: true,
        comment: true,
        createdAt: true,
        reviewer: { select: { fullName: true } },
      },
    }),
  ]);
  if (!user) return jsonError("Account not found.", 404);

  return Response.json({
    user: {
      ...toPublicUser({
        user_id: user.id,
        full_name: user.fullName,
        created_at: user.createdAt,
        account_status: user.accountStatus,
      }),
      role: user.role,
      home_city: user.homeCity,
      phone: user.phone,
      average_rating: reviewSummary._avg.rating,
      review_count: reviewSummary._count._all,
      reviews: reviews.map((review) => ({
        rating: review.rating,
        comment: review.comment,
        created_at: review.createdAt.toISOString(),
        reviewer_display_name: review.reviewer.fullName,
      })),
    },
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id)
    return jsonError("Log in to update your account.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonError("Request body must be valid JSON.", 400);
    }
    throw error;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("Request body must be a JSON object.", 400);
  }
  const input = body as Record<string, unknown>;
  const fullName = input.fullName;
  const homeCity = input.homeCity;
  const phone = input.phone;
  if (
    (fullName !== undefined &&
      (typeof fullName !== "string" ||
        !fullName.trim() ||
        fullName.trim().length > 100)) ||
    (homeCity !== undefined &&
      (typeof homeCity !== "string" ||
        !homeCity.trim() ||
        homeCity.trim().length > 80)) ||
    (phone !== undefined &&
      phone !== null &&
      (typeof phone !== "string" || phone.trim().length > 30)) ||
    (fullName === undefined && homeCity === undefined && phone === undefined)
  ) {
    return jsonError("Provide a valid name, home city, or phone number.", 400);
  }

  const user = await db.user.update({
    where: { id: session.user.id },
    data: {
      ...(typeof fullName === "string" ? { fullName: fullName.trim() } : {}),
      ...(typeof homeCity === "string" ? { homeCity: homeCity.trim() } : {}),
      ...(typeof phone === "string" || phone === null
        ? { phone: typeof phone === "string" ? phone.trim() || null : null }
        : {}),
    },
    select: {
      id: true,
      fullName: true,
      role: true,
      homeCity: true,
      phone: true,
      createdAt: true,
      accountStatus: true,
    },
  });
  return Response.json({
    user: {
      ...toPublicUser({
        user_id: user.id,
        full_name: user.fullName,
        created_at: user.createdAt,
        account_status: user.accountStatus,
      }),
      role: user.role,
      home_city: user.homeCity,
      phone: user.phone,
    },
  });
}
