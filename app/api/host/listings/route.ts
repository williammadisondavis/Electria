import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { canManageListings } from "@/lib/bookings";
import { db } from "@/lib/db";
import {
  categoryImages,
  vehicleCategories,
  type VehicleCategory,
} from "@/lib/listing-view";
import { jsonError, readJsonObject } from "@/lib/route-auth";

function isPhotoUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500) return false;
  if (value.startsWith("/electria/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to manage listings.", 401);
  if (!canManageListings(session.user.role)) {
    return jsonError("Your account cannot manage listings.", 403);
  }

  const listings = await db.listing.findMany({
    where: { vehicle: { ownerId: session.user.id } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      dailyRate: true,
      listingStatus: true,
      pickupCity: true,
      pickupAddress: true,
      pickupArea: true,
      photos: {
        orderBy: { sortOrder: "asc" },
        select: { photoUrl: true, isCover: true },
      },
      availabilityBlocks: {
        orderBy: { startAt: "asc" },
        select: { id: true, startAt: true, endAt: true, reason: true },
      },
      bookings: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          approvedAt: true,
          startAt: true,
          endAt: true,
          totalAmount: true,
          rider: { select: { id: true, fullName: true } },
        },
      },
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          modelYear: true,
          allowedUse: true,
          conditionStatus: true,
          description: true,
          category: { select: { name: true } },
        },
      },
    },
  });

  return Response.json({
    listings: listings.map((listing) => ({
      id: listing.id,
      vehicleId: listing.vehicle.id,
      title: listing.title,
      dailyRate: listing.dailyRate.toFixed(2),
      status: listing.listingStatus,
      city: listing.pickupCity,
      address: listing.pickupAddress,
      area: listing.pickupArea ?? listing.pickupCity,
      category: listing.vehicle.category.name,
      brand: listing.vehicle.brand,
      model: listing.vehicle.model,
      modelYear: listing.vehicle.modelYear,
      allowedUse: listing.vehicle.allowedUse,
      condition: listing.vehicle.conditionStatus,
      description: listing.vehicle.description ?? "",
      photos: listing.photos,
      blocks: listing.availabilityBlocks.map((block) => ({
        ...block,
        startAt: block.startAt.toISOString(),
        endAt: block.endAt.toISOString(),
      })),
      bookings: listing.bookings.map((booking) => ({
        id: booking.id,
        status: booking.status,
        approvedAt: booking.approvedAt?.toISOString() ?? null,
        startAt: booking.startAt.toISOString(),
        endAt: booking.endAt.toISOString(),
        totalAmount: booking.totalAmount.toFixed(2),
        riderId: booking.rider.id,
        riderDisplayName: booking.rider.fullName,
      })),
    })),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to create a listing.", 401);
  if (!canManageListings(session.user.role)) {
    return jsonError("Your account cannot create listings.", 403);
  }

  const parsed = await readJsonObject(request);
  if ("error" in parsed) return parsed.error;
  const input = parsed.body;
  const category = input.category;
  const brand = typeof input.brand === "string" ? input.brand.trim() : "";
  const model = typeof input.model === "string" ? input.model.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const dailyRate = typeof input.dailyRate === "string" ? input.dailyRate : "";
  const city = typeof input.city === "string" ? input.city.trim() : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const area = typeof input.area === "string" ? input.area.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const modelYear =
    input.modelYear === "" || input.modelYear === undefined
      ? null
      : Number(input.modelYear);
  const allowedUse =
    typeof input.allowedUse === "string" ? input.allowedUse.trim() : "both";
  const condition =
    typeof input.condition === "string" ? input.condition.trim() : "";
  const defaultPhoto =
    typeof category === "string"
      ? categoryImages[category as VehicleCategory]
      : undefined;
  const photoUrl =
    typeof input.photoUrl === "string" && input.photoUrl.trim()
      ? input.photoUrl.trim()
      : defaultPhoto;

  if (
    typeof category !== "string" ||
    !vehicleCategories.includes(category as VehicleCategory) ||
    !brand ||
    brand.length > 100 ||
    !model ||
    model.length > 80 ||
    !title ||
    title.length > 120 ||
    !/^\d{1,4}(?:\.\d{1,2})?$/.test(dailyRate) ||
    !city ||
    city.length > 80 ||
    !address ||
    address.length > 255 ||
    area.length > 120 ||
    !description ||
    description.length > 5000 ||
    (modelYear !== null &&
      (!Number.isInteger(modelYear) ||
        modelYear < 1900 ||
        modelYear > new Date().getUTCFullYear() + 1)) ||
    !["both", "rental", "personal"].includes(allowedUse) ||
    allowedUse.length > 20 ||
    !["excellent", "good", "fair"].includes(condition) ||
    condition.length > 20 ||
    !isPhotoUrl(photoUrl)
  ) {
    return jsonError("Enter valid vehicle and listing details.", 400);
  }

  const rate = new Prisma.Decimal(dailyRate);
  if (rate.lt(1) || rate.gt(1000)) {
    return jsonError("Daily rate must be between $1 and $1,000.", 400);
  }
  const type = await db.vehicleType.findUnique({ where: { name: category } });
  if (!type) return jsonError("Vehicle type not found.", 400);

  const listing = await db.$transaction(async (transaction) => {
    const vehicle = await transaction.vehicle.create({
      data: {
        ownerId: session.user.id,
        categoryId: type.id,
        brand,
        model,
        modelYear,
        description,
        allowedUse,
        conditionStatus: condition,
      },
      select: { id: true },
    });
    return transaction.listing.create({
      data: {
        vehicleId: vehicle.id,
        title,
        dailyRate: rate,
        currency: "USD",
        pickupCity: city,
        pickupAddress: address,
        pickupArea: area || null,
        listingStatus: "active",
        photos: {
          create: {
            photoUrl,
            sortOrder: 0,
            isCover: true,
          },
        },
      },
      select: { id: true, title: true, dailyRate: true, listingStatus: true },
    });
  });

  return Response.json(
    {
      listing: {
        id: listing.id,
        title: listing.title,
        dailyRate: listing.dailyRate.toFixed(2),
        status: listing.listingStatus,
      },
    },
    { status: 201 },
  );
}
