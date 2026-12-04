import type { Metadata } from "next";
import AccountProfile from "./account-profile";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return <AccountProfile />;
}
