import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link className="brand" href="/">
          H&amp;G{" "}<span className="brand__accent">Water</span>{" "}Refilling Station
        </Link>
        <Link className="site-header__admin-link" href="/admin/login">
          Admin login
        </Link>
      </div>
    </header>
  );
}
