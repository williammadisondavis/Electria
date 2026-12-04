import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { toPublicUser } from "@/lib/api-contract";

const roles = ["rider", "renter", "both"] as const;

function isRole(value: unknown): value is (typeof roles)[number] {
  return (
    typeof value === "string" && roles.includes(value as (typeof roles)[number])
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      );
    }
    throw error;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { error: "Request body must be a JSON object." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const fullName =
    typeof input.fullName === "string" ? input.fullName.trim() : "";
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const homeCity =
    typeof input.homeCity === "string" ? input.homeCity.trim() : "";
  const dateOfBirth =
    typeof input.dateOfBirth === "string" ? input.dateOfBirth : "";
  const date = new Date(`${dateOfBirth}T00:00:00.000Z`);

  if (
    !fullName ||
    fullName.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !homeCity ||
    homeCity.length > 80 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateOfBirth ||
    date > new Date() ||
    !isRole(input.role)
  ) {
    return Response.json(
      { error: "Enter valid signup details." },
      { status: 400 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await db.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        homeCity,
        dateOfBirth: date,
        role: input.role,
      },
    });

    return Response.json(
      {
        user: {
          ...toPublicUser({
            user_id: user.id,
            full_name: user.fullName,
            created_at: user.createdAt,
            account_status: user.accountStatus,
          }),
          role: user.role,
          home_city: user.homeCity,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return Response.json({ error: "Email in use." }, { status: 409 });
    }
    throw error;
  }
}
