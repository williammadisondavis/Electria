import type { Metadata } from "next";
import BookingDetail from "./booking-detail";

export const metadata: Metadata = { title: "Booking details" };

export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BookingDetail id={id} />;
}
