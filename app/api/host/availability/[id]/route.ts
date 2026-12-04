import { auth } from "@/auth";
import { canManageListings } from "@/lib/bookings";
import { isUuid } from "@/lib/api-contract";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id)
    return jsonError("Log in to manage availability.", 401);
  if (!canManageListings(session.user.role)) {
    return jsonError("Your account cannot manage availability.", 403);
  }
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Availability id must be a UUID.", 400);

  const deleted = await db.availabilityBlock.deleteMany({
    where: { id, listing: { vehicle: { ownerId: session.user.id } } },
  });
  if (deleted.count === 0)
    return jsonError("Availability block not found.", 404);
  return Response.json({ deleted: true });
}
