export const vehicleCategories = [
  "E-bike",
  "E-scooter",
  "E-skateboard",
] as const;
export type VehicleCategory = (typeof vehicleCategories)[number];

export const categoryImages: Record<VehicleCategory, string> = {
  "E-bike": "/electria/bike.webp",
  "E-scooter": "/electria/scooter.webp",
  "E-skateboard": "/electria/board.webp",
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function formatMoney(amount: string) {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed)) {
    throw new RangeError("Money amount must be a valid decimal string.");
  }
  return currency.format(parsed);
}
