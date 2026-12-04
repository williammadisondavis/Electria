import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL must be configured before running the seed.");
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const demoPassword = "Password123!";
const users = [
  {
    email: "rider@electria.demo",
    fullName: "Riley Rider",
    role: "rider" as const,
    homeCity: "Atlanta",
  },
  {
    email: "renter@electria.demo",
    fullName: "Morgan L.",
    role: "renter" as const,
    homeCity: "Decatur",
  },
  {
    email: "both@electria.demo",
    fullName: "Taylor Both",
    role: "both" as const,
    homeCity: "Atlanta",
  },
  {
    email: "dana@electria.demo",
    fullName: "Dana K.",
    role: "renter" as const,
    homeCity: "Atlanta",
  },
  {
    email: "alex@electria.demo",
    fullName: "Alex T.",
    role: "renter" as const,
    homeCity: "Atlanta",
  },
];

const vehicles = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    ownerEmail: "renter@electria.demo",
    type: "E-bike",
    brand: "Rad Power",
    model: "RadCity commuter",
    title: "RadCity commuter",
    rate: "32.00",
    city: "Decatur",
    area: "Downtown Decatur",
    address: "Downtown Decatur, GA",
    description:
      "A comfortable step-through ride for errands and the ride across town. A lock and charger come with the rental.",
    image: "/electria/bike.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    ownerEmail: "dana@electria.demo",
    type: "E-scooter",
    brand: "Xiaomi",
    model: "M365",
    title: "Xiaomi M365",
    rate: "18.00",
    city: "Atlanta",
    area: "Midtown",
    address: "Midtown, Atlanta, GA",
    description:
      "A folding scooter for short trips. Pick it up fully charged near Midtown and bring it back folded or ready to ride.",
    image: "/electria/scooter.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    ownerEmail: "alex@electria.demo",
    type: "E-skateboard",
    brand: "Boosted",
    model: "Electric longboard",
    title: "Electric longboard",
    rate: "25.00",
    city: "Atlanta",
    area: "Old Fourth Ward",
    address: "Old Fourth Ward, Atlanta, GA",
    description:
      "A flexible electric longboard with a handheld remote. Best for riders who are comfortable with a standard longboard.",
    image: "/electria/board.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000104",
    ownerEmail: "both@electria.demo",
    type: "E-bike",
    brand: "Trek",
    model: "Greenway",
    title: "Greenway e-bike",
    rate: "38.00",
    city: "Atlanta",
    area: "Grant Park",
    address: "Grant Park, Atlanta, GA",
    description:
      "An upright e-bike for paved paths and neighborhood rides. The rear rack has room for a small bag.",
    image: "/electria/bike.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000105",
    ownerEmail: "renter@electria.demo",
    type: "E-scooter",
    brand: "Segway",
    model: "Ninebot Max",
    title: "Folding city scooter",
    rate: "22.00",
    city: "Decatur",
    area: "Oakhurst",
    address: "Oakhurst, Decatur, GA",
    description:
      "A compact scooter with adjustable speed settings. Meet in Oakhurst for a quick overview of the controls.",
    image: "/electria/scooter.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000106",
    ownerEmail: "dana@electria.demo",
    type: "E-bike",
    brand: "Aventon",
    model: "Level.2",
    title: "Midtown commuter e-bike",
    rate: "29.00",
    city: "Atlanta",
    area: "Midtown",
    address: "Midtown, Atlanta, GA",
    description:
      "A dependable commuter with a removable battery and rear rack.",
    image: "/electria/bike.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000107",
    ownerEmail: "alex@electria.demo",
    type: "E-scooter",
    brand: "Segway",
    model: "Ninebot F2",
    title: "BeltLine electric scooter",
    rate: "20.00",
    city: "Atlanta",
    area: "Old Fourth Ward",
    address: "Old Fourth Ward, Atlanta, GA",
    description: "A foldable scooter handy for short BeltLine trips.",
    image: "/electria/scooter.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000108",
    ownerEmail: "both@electria.demo",
    type: "E-skateboard",
    brand: "Meepo",
    model: "V5",
    title: "Neighborhood electric board",
    rate: "24.00",
    city: "Decatur",
    area: "Downtown Decatur",
    address: "Downtown Decatur, GA",
    description: "A compact board with a handheld remote and safety gear.",
    image: "/electria/board.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000109",
    ownerEmail: "renter@electria.demo",
    type: "E-bike",
    brand: "Specialized",
    model: "Turbo Vado",
    title: "Decatur town e-bike",
    rate: "35.00",
    city: "Decatur",
    area: "Oakhurst",
    address: "Oakhurst, Decatur, GA",
    description: "A smooth ride for neighborhood trips and local trails.",
    image: "/electria/bike.webp",
  },
  {
    id: "00000000-0000-4000-8000-000000000110",
    ownerEmail: "dana@electria.demo",
    type: "E-skateboard",
    brand: "Backfire",
    model: "G2",
    title: "City electric longboard",
    rate: "21.00",
    city: "Atlanta",
    area: "Midtown",
    address: "Midtown, Atlanta, GA",
    description:
      "An easy-to-carry board for riders comfortable on a longboard.",
    image: "/electria/board.webp",
  },
] as const;

function addDays(date: Date, count: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + count);
  return next;
}

function midnightUtc(date: Date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

async function main() {
  const seedNow = new Date();
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const userIds = new Map<string, string>();

  for (const user of users) {
    const record = await db.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        homeCity: user.homeCity,
        role: user.role,
      },
      create: {
        ...user,
        passwordHash,
        dateOfBirth: new Date("1998-06-15T00:00:00.000Z"),
      },
    });
    userIds.set(user.email, record.id);
  }

  const typeNames = ["E-bike", "E-scooter", "E-skateboard"];
  const typeIds = new Map<string, string>();
  for (const name of typeNames) {
    const type = await db.vehicleType.upsert({
      where: { name },
      update: {},
      create: {
        name,
        description: `Electric ${name.slice(2).toLowerCase()} for local trips.`,
      },
    });
    typeIds.set(name, type.id);
  }

  const listingIds = new Map<string, string>();
  for (const [index, vehicle] of vehicles.entries()) {
    const ownerId = userIds.get(vehicle.ownerEmail);
    const categoryId = typeIds.get(vehicle.type);
    if (!ownerId || !categoryId) {
      throw new Error(`Missing seed relation for ${vehicle.title}.`);
    }

    await db.vehicle.upsert({
      where: { id: vehicle.id },
      update: {
        ownerId,
        categoryId,
        brand: vehicle.brand,
        model: vehicle.model,
        description: vehicle.description,
        allowedUse: "both",
        conditionStatus: "good",
        modelYear: 2024,
      },
      create: {
        id: vehicle.id,
        ownerId,
        categoryId,
        brand: vehicle.brand,
        model: vehicle.model,
        description: vehicle.description,
        allowedUse: "both",
        conditionStatus: "good",
        modelYear: 2024,
      },
    });

    const listing = await db.listing.upsert({
      where: { vehicleId: vehicle.id },
      update: {
        title: vehicle.title,
        dailyRate: vehicle.rate,
        currency: "USD",
        pickupCity: vehicle.city,
        pickupAddress: vehicle.address,
        pickupArea: vehicle.area,
        listingStatus: "active",
      },
      create: {
        vehicleId: vehicle.id,
        title: vehicle.title,
        dailyRate: vehicle.rate,
        currency: "USD",
        pickupCity: vehicle.city,
        pickupAddress: vehicle.address,
        pickupArea: vehicle.area,
        listingStatus: "active",
      },
    });
    listingIds.set(vehicle.id, listing.id);

    await db.listingPhoto.deleteMany({ where: { listingId: listing.id } });
    await db.listingPhoto.create({
      data: {
        listingId: listing.id,
        photoUrl: vehicle.image,
        sortOrder: 0,
        isCover: true,
      },
    });

    if (index === 0 || index === 3) {
      const startAt = midnightUtc(addDays(seedNow, 45 + index));
      await db.availabilityBlock.upsert({
        where: {
          id:
            index === 0
              ? "00000000-0000-4000-8000-000000000201"
              : "00000000-0000-4000-8000-000000000202",
        },
        update: {
          listingId: listing.id,
          startAt,
          endAt: addDays(startAt, 2),
          reason: "Owner unavailable",
        },
        create: {
          id:
            index === 0
              ? "00000000-0000-4000-8000-000000000201"
              : "00000000-0000-4000-8000-000000000202",
          listingId: listing.id,
          startAt,
          endAt: addDays(startAt, 2),
          reason: "Owner unavailable",
        },
      });
    }
  }

  const riderId = userIds.get("rider@electria.demo");
  const renterId = userIds.get("renter@electria.demo");
  if (!riderId || !renterId) {
    throw new Error("Demo rider and renter must exist.");
  }

  const dates = [
    { start: addDays(seedNow, 12), end: addDays(seedNow, 14) },
    { start: addDays(seedNow, 20), end: addDays(seedNow, 23) },
    { start: addDays(seedNow, 28), end: addDays(seedNow, 30) },
    { start: addDays(seedNow, -12), end: addDays(seedNow, -10) },
    { start: addDays(seedNow, 36), end: addDays(seedNow, 38) },
    { start: addDays(seedNow, -7), end: addDays(seedNow, -5) },
  ].map(({ start, end }) => ({
    start: midnightUtc(start),
    end: midnightUtc(end),
  }));
  const bookingRows = [
    {
      id: "00000000-0000-4000-8000-000000000301",
      listingKey: vehicles[0].id,
      status: "requested" as const,
      approvedAt: null,
      dates: dates[0],
    },
    {
      id: "00000000-0000-4000-8000-000000000302",
      listingKey: vehicles[2].id,
      status: "requested" as const,
      approvedAt: seedNow,
      dates: dates[1],
    },
    {
      id: "00000000-0000-4000-8000-000000000303",
      listingKey: vehicles[3].id,
      status: "confirmed" as const,
      approvedAt: new Date(),
      dates: dates[2],
    },
    {
      id: "00000000-0000-4000-8000-000000000304",
      listingKey: vehicles[4].id,
      status: "completed" as const,
      approvedAt: addDays(seedNow, -14),
      dates: dates[3],
    },
    {
      id: "00000000-0000-4000-8000-000000000305",
      listingKey: vehicles[5].id,
      status: "cancelled" as const,
      approvedAt: null,
      dates: dates[4],
    },
    {
      id: "00000000-0000-4000-8000-000000000306",
      listingKey: vehicles[8].id,
      status: "confirmed" as const,
      approvedAt: addDays(seedNow, -8),
      dates: dates[5],
    },
  ];

  const bookingIds = new Map<string, string>();
  for (const [index, row] of bookingRows.entries()) {
    const listingId = listingIds.get(row.listingKey);
    if (!listingId) {
      throw new Error(`Missing seeded listing for booking ${row.id}.`);
    }
    const listing = await db.listing.findUniqueOrThrow({
      where: { id: listingId },
      select: { dailyRate: true },
    });
    const days = Math.max(
      1,
      Math.ceil(
        (row.dates.end.getTime() - row.dates.start.getTime()) / 86_400_000,
      ),
    );
    const fee = new Prisma.Decimal("5.00");
    const rate = new Prisma.Decimal(listing.dailyRate);
    const total = rate.mul(days).plus(fee);
    const booking = await db.booking.upsert({
      where: { id: row.id },
      update: {
        listingId,
        riderId,
        startAt: row.dates.start,
        endAt: row.dates.end,
        status: row.status,
        approvedAt: row.approvedAt,
        dailyRateAtBooking: rate,
        serviceFee: fee,
        totalAmount: total,
        currency: "USD",
      },
      create: {
        id: row.id,
        listingId,
        riderId,
        startAt: row.dates.start,
        endAt: row.dates.end,
        status: row.status,
        approvedAt: row.approvedAt,
        dailyRateAtBooking: rate,
        serviceFee: fee,
        totalAmount: total,
        currency: "USD",
      },
    });
    bookingIds.set(row.id, booking.id);

    if (index < 2) {
      await db.payment.upsert({
        where: {
          stripePaymentId: `demo_${index === 0 ? "failed" : "awaiting"}_${booking.id}`,
        },
        update: {
          bookingId: booking.id,
          amount: total,
          currency: "USD",
          status: "failed",
          paidAt: null,
        },
        create: {
          bookingId: booking.id,
          stripePaymentId: `demo_${index === 0 ? "failed" : "awaiting"}_${booking.id}`,
          amount: total,
          currency: "USD",
          status: "failed",
        },
      });
    }
  }

  const completedId = bookingIds.get(bookingRows[3].id);
  const confirmedId = bookingIds.get(bookingRows[2].id);
  const pastConfirmedId = bookingIds.get(bookingRows[5].id);
  if (!completedId || !confirmedId || !pastConfirmedId) {
    throw new Error("Seed booking relations are incomplete.");
  }

  for (const bookingId of [confirmedId, pastConfirmedId]) {
    const row = bookingRows.find((candidate) => candidate.id === bookingId);
    if (!row) throw new Error(`Missing seed booking ${bookingId}.`);
    const listingId = listingIds.get(row.listingKey);
    if (!listingId)
      throw new Error(`Missing listing for seed booking ${bookingId}.`);
    const listing = await db.listing.findUniqueOrThrow({
      where: { id: listingId },
      select: { dailyRate: true },
    });
    const days = Math.max(
      1,
      Math.ceil(
        (row.dates.end.getTime() - row.dates.start.getTime()) / 86_400_000,
      ),
    );
    const amount = new Prisma.Decimal(listing.dailyRate)
      .mul(days)
      .plus(new Prisma.Decimal("5.00"));
    await db.payment.upsert({
      where: { stripePaymentId: `demo_succeeded_${bookingId}` },
      update: {
        bookingId,
        amount,
        currency: "USD",
        status: "succeeded",
        paidAt: seedNow,
      },
      create: {
        bookingId,
        stripePaymentId: `demo_succeeded_${bookingId}`,
        amount,
        currency: "USD",
        status: "succeeded",
        paidAt: seedNow,
      },
    });
  }

  const renterBothId = userIds.get("both@electria.demo");
  if (!renterBothId) throw new Error("Demo both-role account is missing.");

  const messages = [
    {
      id: "00000000-0000-4000-8000-000000000401",
      bookingId: confirmedId,
      senderId: riderId,
      body: "Hi! Is pickup near the park entrance?",
    },
    {
      id: "00000000-0000-4000-8000-000000000402",
      bookingId: confirmedId,
      senderId: renterBothId,
      body: "Yes, I can meet you by the Grant Park entrance.",
    },
  ];
  for (const message of messages) {
    await db.message.upsert({
      where: { id: message.id },
      update: message,
      create: message,
    });
  }

  const reviews = [
    {
      bookingId: completedId,
      reviewerId: riderId,
      revieweeId: renterId,
      rating: 5,
      comment: "Friendly owner and the ride was in great condition.",
    },
    {
      bookingId: completedId,
      reviewerId: renterId,
      revieweeId: riderId,
      rating: 5,
      comment: "Returned on time and took great care of the bike.",
    },
  ];
  for (const review of reviews) {
    await db.review.upsert({
      where: {
        bookingId_reviewerId: {
          bookingId: review.bookingId,
          reviewerId: review.reviewerId,
        },
      },
      update: {
        revieweeId: review.revieweeId,
        rating: review.rating,
        comment: review.comment,
      },
      create: review,
    });
  }

  console.info(
    "Seeded 5 demo users, 10 listings, 6 bookings, and related demo data.",
  );
}

main().finally(() => db.$disconnect());
