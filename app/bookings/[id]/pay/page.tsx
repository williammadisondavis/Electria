import type { Metadata } from "next";
import PaymentForm from "./payment-form";

export const metadata: Metadata = { title: "Pay for booking" };

export default async function PayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PaymentForm bookingId={id} />;
}
