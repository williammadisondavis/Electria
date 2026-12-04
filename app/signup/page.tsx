import type { Metadata } from "next";
import SignupForm from "./signup-form";

export const metadata: Metadata = { title: "Sign up" };

function safeReturnTo(value: string | string[] | undefined) {
  if (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
  ) {
    return value;
  }
  return "/browse";
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = await searchParams;
  return <SignupForm returnTo={safeReturnTo(callbackUrl)} />;
}
