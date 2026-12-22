"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";
import { ApiError, apiGet, apiRequest } from "@/lib/api-client";
import type { AdminIdentity } from "@/types/api";

const navigation = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/walk-in", label: "Walk-in" },
  { href: "/admin/archive", label: "Archive" },
  { href: "/admin/expenses", label: "Expenses" },
  { href: "/admin/settings", label: "Settings" },
] as const;

interface AuthResult {
  pathname: string;
  retryCount: number;
  identity: AdminIdentity | null;
  error: string | null;
}

export function AdminGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [retryCount, setRetryCount] = useState(0);
  const [authResult, setAuthResult] = useState<AuthResult>({
    pathname: "",
    retryCount: -1,
    identity: null,
    error: null,
  });
  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) {
      return;
    }
    const controller = new AbortController();
    apiGet<AdminIdentity>("/auth/me", { signal: controller.signal })
      .then((identity) => {
        if (!controller.signal.aborted) {
          setAuthResult({ pathname, retryCount, identity, error: null });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setAuthResult({
          pathname,
          retryCount,
          identity: null,
          error: error instanceof Error ? error.message : "Admin access could not be verified.",
        });
      });

    return () => controller.abort();
  }, [isLoginPage, pathname, retryCount, router]);

  if (isLoginPage) {
    return children;
  }

  const isLoading =
    authResult.pathname !== pathname || authResult.retryCount !== retryCount;
  if (isLoading) {
    return (
      <main className="admin-gate page-shell">
        <StateMessage
          description="Checking your admin session."
          state="loading"
          title="Loading admin area"
        />
      </main>
    );
  }

  if (authResult.error) {
    return (
      <main className="admin-gate page-shell">
        <StateMessage
          description={authResult.error}
          state="error"
          title="Admin area is unavailable"
        />
        <Button onClick={() => setRetryCount((count) => count + 1)} variant="secondary">
          Try again
        </Button>
      </main>
    );
  }

  if (!authResult.identity) {
    return null;
  }

  return <AdminShell identity={authResult.identity}>{children}</AdminShell>;
}

function AdminShell({
  identity,
  children,
}: {
  identity: AdminIdentity;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } catch (error: unknown) {
      setLogoutError(
        error instanceof Error ? error.message : "You could not be signed out. Try again.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string): boolean {
    return pathname === href;
  }

  const primaryLinks = navigation.filter(
    (item) =>
      item.href === "/admin/dashboard" ||
      item.href === "/admin/orders" ||
      item.href === "/admin/walk-in",
  );
  const moreLinks = navigation.filter(
    (item) =>
      item.href === "/admin/archive" ||
      item.href === "/admin/expenses" ||
      item.href === "/admin/settings",
  );

  return (
    <div className="admin-layout">
      <aside aria-label="Admin navigation" className="admin-sidebar">
        <Link className="admin-brand" href="/admin/dashboard">
          H&amp;G <span className="admin-brand__accent">Water</span>
          <span className="admin-brand__badge">Admin</span>
        </Link>
        <nav className="admin-sidebar__nav">
          {navigation.map((item) => (
            <Link
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`admin-nav-link${isActive(item.href) ? " admin-nav-link--active" : ""}`}
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar__footer">
          <span className="admin-email">{identity.email}</span>
          <Button
            disabled={loggingOut}
            onClick={logout}
            variant="secondary"
          >
            {loggingOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <Link className="admin-brand admin-brand--mobile" href="/admin/dashboard">
            H&amp;G <span className="admin-brand__accent">Water</span>
          </Link>
          <div className="admin-topbar__account">
            <span className="admin-email">{identity.email}</span>
            <Button disabled={loggingOut} onClick={logout} variant="ghost">
              {loggingOut ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        </header>
        <main className="admin-main">
          {logoutError ? (
            <StateMessage description={logoutError} state="error" title="Sign out failed" />
          ) : null}
          {children}
        </main>
      </div>

      <nav aria-label="Admin navigation" className="admin-mobile-nav">
        {primaryLinks.map((item) => (
          <Link
            aria-current={isActive(item.href) ? "page" : undefined}
            className={`admin-mobile-link${isActive(item.href) ? " admin-mobile-link--active" : ""}`}
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        ))}
        <button
          aria-expanded={moreOpen}
          className="admin-mobile-link"
          onClick={() => setMoreOpen((open) => !open)}
          type="button"
        >
          More
        </button>
      </nav>
      {moreOpen ? (
        <div className="admin-mobile-menu">
          {moreLinks.map((item) => (
            <Link
              aria-current={isActive(item.href) ? "page" : undefined}
              className="admin-nav-link"
              href={item.href}
              key={item.href}
              onClick={() => setMoreOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <Button disabled={loggingOut} onClick={logout} variant="secondary">
            Sign out
          </Button>
        </div>
      ) : null}
    </div>
  );
}
