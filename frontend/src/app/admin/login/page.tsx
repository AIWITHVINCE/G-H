import Link from "next/link";
import type { Metadata } from "next";

import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" href="/">
            H&amp;G{" "}<span className="brand__accent">Water</span>{" "}Refilling Station
          </Link>
        </div>
      </header>
      <AdminLoginForm />
    </>
  );
}
