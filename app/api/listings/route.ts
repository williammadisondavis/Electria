import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { vehicleCategories } from "@/lib/listing-view";
import { jsonError } from "@/lib/route-auth";

const ownerSelect = {
  id: true,
  fullName: true,
  reviewsReceived: { select: { rating: true } },
} as const;

function averageRating(ratings: { rating: number }[]) {
  if (ratings.length === 0) return null;
  return (
    ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const city = params.get("city")?.trim() ?? "";
  const type = params.get("type")?.trim() ?? "";
  const maxPrice = params.get("maxPrice")?.trim() ?? "";
  const sort = params.get("sort")?.trim() ?? "price-low";

  if (city.length > 80) return jsonError("City is too long.", 400);
  if (type && !vehicleCategories.includes(type as VehicleCategory)) {
    return jsonError("Vehicle type is invalid.", 400);
  }
  if (
    maxPrice &&
    (!/^\d{1,4}(?:\.\d{1,2})?$/.test(maxPrice) || Number(maxPrice) > 1000)
  ) {
    return jsonError("Maximum price must be between $0 and $1,000.", 400);
  }
  if (!["price-low", "price-high", "featured"].includes(sort)) {
    return jsonError("Sort option is invalid.", 400);
  }

  const [rows, cityRows] = await Promise.all([
    db.listing.findMany({
      where: {
        listingStatus: "active",
        ...(city ? { pickupCity: { equals: city, mode: "insensitive" } } : {}),
        ...(type ? { vehicle: { category: { name: type } } } : {}),
        ...(maxPrice
          ? { dailyRate: { lte: new Prisma.Decimal(maxPrice) } }
          : {}),
      },
      orderBy:
        sort === "price-high"
          ? { dailyRate: "desc" }
          : sort === "featured"
            ? { createdAt: "desc" }
            : { dailyRate: "asc" },
      take: 100,
      select: {
        id: true,
        title: true,
        dailyRate: true,
        currency: true,
        pickupCity: true,
        pickupArea: true,
        photos: {
          where: { isCover: true },
          take: 1,
          select: { photoUrl: true },
        },
        vehicle: {
          select: {
            category: { select: { name: true } },
            owner: { select: ownerSelect },
          },
        },
      },
    }),
    db.listing.findMany({
      where: { listingStatus: "active" },
      distinct: ["pickupCity"],
      orderBy: { pickupCity: "asc" },
      select: { pickupCity: true },
    }),
  ]);

  return Response.json({
    cities: cityRows.map((row) => row.pickupCity),
    listings: rows.map((row) => ({
      id: row.id,
      title: row.title,
      dailyRate: row.dailyRate.toFixed(2),
      currency: row.currency.trim(),
      city: row.pickupCity,
      area: row.pickupArea ?? row.pickupCity,
      category: row.vehicle.category.name,
      photoUrl: row.photos[0]?.photoUrl ?? null,
      ownerDisplayName: row.vehicle.owner.fullName,
      averageRating: averageRating(row.vehicle.owner.reviewsReceived),
      reviewCount: row.vehicle.owner.reviewsReceived.length,
    })),
  });
}

type VehicleCategory = (typeof vehicleCategories)[number];
