export const paymentGatewayLabel = "Simulated test gateway";
export const simulatedSuccessCard = "4242424242424242";

export function simulateTestPayment(cardNumber: string) {
  const normalized = cardNumber.replace(/[\s-]/g, "");
  if (!/^\d{16}$/.test(normalized)) {
    throw new RangeError("Enter a 16-digit test card number.");
  }
  return normalized === simulatedSuccessCard ? "succeeded" : "failed";
}
