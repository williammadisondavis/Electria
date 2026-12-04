import { db } from "@/lib/db";
import { isUuid } from "@/lib/api-contract";
import { jsonError } from "@/lib/route-auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Listing id must be a UUID.", 400);

  const listing = await db.listing.findFirst({
    where: { id, listingStatus: "active" },
    select: {
      id: true,
      title: true,
      dailyRate: true,
      currency: true,
      pickupCity: true,
      pickupAddress: true,
      pickupArea: true,
      vehicle: {
        select: {
          brand: true,
          model: true,
          modelYear: true,
          description: true,
          conditionStatus: true,
          category: { select: { name: true } },
          owner: {
            select: {
              id: true,
              fullName: true,
              reviewsReceived: { select: { rating: true } },
            },
          },
        },
      },
      photos: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, photoUrl: true, isCover: true },
      },
    },
  });
  if (!listing) return jsonError("Listing not found.", 404);

  const ratings = listing.vehicle.owner.reviewsReceived;
  const averageRating =
    ratings.length === 0
      ? null
      : ratings.reduce((total, review) => total + review.rating, 0) /
        ratings.length;

  return Response.json({
    listing: {
      id: listing.id,
      title: listing.title,
      dailyRate: listing.dailyRate.toFixed(2),
      currency: listing.currency.trim(),
      city: listing.pickupCity,
      address: listing.pickupAddress,
      area: listing.pickupArea ?? listing.pickupCity,
      category: listing.vehicle.category.name,
      brand: listing.vehicle.brand,
      model: listing.vehicle.model,
      modelYear: listing.vehicle.modelYear,
      description: listing.vehicle.description ?? "",
      condition: listing.vehicle.conditionStatus,
      ownerDisplayName: listing.vehicle.owner.fullName,
      averageRating,
      reviewCount: ratings.length,
      photos: listing.photos,
    },
  });
}
