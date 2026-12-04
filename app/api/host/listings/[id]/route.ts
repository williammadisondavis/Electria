import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { canManageListings } from "@/lib/bookings";
import { isUuid } from "@/lib/api-contract";
import { db } from "@/lib/db";
import { vehicleCategories, type VehicleCategory } from "@/lib/listing-view";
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to edit listings.", 401);
  if (!canManageListings(session.user.role)) {
    return jsonError("Your account cannot edit listings.", 403);
  }
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Listing id must be a UUID.", 400);
  const parsed = await readJsonObject(request);
  if ("error" in parsed) return parsed.error;
  const input = parsed.body;
  const listing = await db.listing.findFirst({
    where: { id, vehicle: { ownerId: session.user.id } },
    select: { id: true, vehicleId: true },
  });
  if (!listing) return jsonError("Listing not found.", 404);

  const action = input.action;
  if (action !== undefined && action !== "pause" && action !== "publish") {
    return jsonError("Listing action must be pause or publish.", 400);
  }

  const title =
    input.title === undefined
      ? undefined
      : typeof input.title === "string"
        ? input.title.trim()
        : null;
  const dailyRate =
    input.dailyRate === undefined
      ? undefined
      : typeof input.dailyRate === "string"
        ? input.dailyRate
        : null;
  const city =
    input.city === undefined
      ? undefined
      : typeof input.city === "string"
        ? input.city.trim()
        : null;
  const address =
    input.address === undefined
      ? undefined
      : typeof input.address === "string"
        ? input.address.trim()
        : null;
  const area =
    input.area === undefined
      ? undefined
      : typeof input.area === "string"
        ? input.area.trim()
        : null;
  const description =
    input.description === undefined
      ? undefined
      : typeof input.description === "string"
        ? input.description.trim()
        : null;
  const brand =
    input.brand === undefined
      ? undefined
      : typeof input.brand === "string"
        ? input.brand.trim()
        : null;
  const model =
    input.model === undefined
      ? undefined
      : typeof input.model === "string"
        ? input.model.trim()
        : null;
  const category = input.category;
  const condition =
    input.condition === undefined
      ? undefined
      : typeof input.condition === "string"
        ? input.condition.trim()
        : null;
  const allowedUse =
    input.allowedUse === undefined
      ? undefined
      : typeof input.allowedUse === "string"
        ? input.allowedUse.trim()
        : null;
  const modelYear =
    input.modelYear === undefined
      ? undefined
      : input.modelYear === null || input.modelYear === ""
        ? null
        : Number(input.modelYear);
  const photoUrl =
    typeof input.photoUrl === "string" && input.photoUrl.trim()
      ? input.photoUrl.trim()
      : undefined;

  if (
    (title !== undefined && (!title || title.length > 120)) ||
    (dailyRate !== undefined &&
      (dailyRate === null || !/^\d{1,4}(?:\.\d{1,2})?$/.test(dailyRate))) ||
    (city !== undefined && (!city || city.length > 80)) ||
    (address !== undefined && (!address || address.length > 255)) ||
    (area !== undefined && area !== null && area.length > 120) ||
    (description !== undefined &&
      (description === null || description.length > 5000)) ||
    (brand !== undefined && (!brand || brand.length > 100)) ||
    (model !== undefined && (!model || model.length > 80)) ||
    (condition !== undefined &&
      (!condition || !["excellent", "good", "fair"].includes(condition))) ||
    (allowedUse !== undefined &&
      (!allowedUse || !["both", "rental", "personal"].includes(allowedUse))) ||
    (category !== undefined &&
      (typeof category !== "string" ||
        !vehicleCategories.includes(category as VehicleCategory))) ||
    (modelYear !== undefined &&
      modelYear !== null &&
      (!Number.isInteger(modelYear) ||
        modelYear < 1900 ||
        modelYear > new Date().getUTCFullYear() + 1)) ||
    (photoUrl !== undefined && !isPhotoUrl(photoUrl))
  ) {
    return jsonError("Listing update contains invalid fields.", 400);
  }
  if (
    title === undefined &&
    dailyRate === undefined &&
    city === undefined &&
    address === undefined &&
    area === undefined &&
    description === undefined &&
    brand === undefined &&
    model === undefined &&
    category === undefined &&
    condition === undefined &&
    allowedUse === undefined &&
    modelYear === undefined &&
    photoUrl === undefined &&
    action === undefined
  ) {
    return jsonError("Provide at least one listing change.", 400);
  }

  const price =
    dailyRate === undefined ? undefined : new Prisma.Decimal(dailyRate!);
  if (price && (price.lt(1) || price.gt(1000))) {
    return jsonError("Daily rate must be between $1 and $1,000.", 400);
  }
  const vehicleType =
    typeof category === "string"
      ? await db.vehicleType.findUnique({ where: { name: category } })
      : null;
  if (typeof category === "string" && !vehicleType) {
    return jsonError("Vehicle type not found.", 400);
  }

  const updated = await db.$transaction(async (transaction) => {
    const listingData: Prisma.ListingUncheckedUpdateInput = {};
    if (title !== undefined) listingData.title = title!;
    if (price) listingData.dailyRate = price;
    if (city !== undefined) listingData.pickupCity = city!;
    if (address !== undefined) listingData.pickupAddress = address!;
    if (area !== undefined) listingData.pickupArea = area;
    if (action === "pause") listingData.listingStatus = "paused";
    if (action === "publish") listingData.listingStatus = "active";
    const vehicleData: Prisma.VehicleUncheckedUpdateInput = {};
    if (brand !== undefined) vehicleData.brand = brand!;
    if (model !== undefined) vehicleData.model = model!;
    if (description !== undefined) vehicleData.description = description;
    if (condition !== undefined) vehicleData.conditionStatus = condition!;
    if (allowedUse !== undefined) vehicleData.allowedUse = allowedUse!;
    if (modelYear !== undefined) vehicleData.modelYear = modelYear;
    if (vehicleType) vehicleData.categoryId = vehicleType.id;

    if (Object.keys(listingData).length > 0) {
      await transaction.listing.update({ where: { id }, data: listingData });
    }
    if (Object.keys(vehicleData).length > 0) {
      await transaction.vehicle.update({
        where: { id: listing.vehicleId },
        data: vehicleData,
      });
    }
    if (photoUrl !== undefined) {
      await transaction.listingPhoto.updateMany({
        where: { listingId: id },
        data: { isCover: false },
      });
      const cover = await transaction.listingPhoto.findFirst({
        where: { listingId: id },
        orderBy: { sortOrder: "asc" },
        select: { id: true },
      });
      if (cover) {
        await transaction.listingPhoto.update({
          where: { id: cover.id },
          data: { photoUrl, isCover: true },
        });
      } else {
        await transaction.listingPhoto.create({
          data: { listingId: id, photoUrl, isCover: true },
        });
      }
    }
    return transaction.listing.findUniqueOrThrow({
      where: { id },
      select: { id: true, title: true, dailyRate: true, listingStatus: true },
    });
  });

  return Response.json({
    listing: {
      id: updated.id,
      title: updated.title,
      dailyRate: updated.dailyRate.toFixed(2),
      status: updated.listingStatus,
    },
  });
}
