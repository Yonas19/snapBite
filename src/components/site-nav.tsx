"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, ShieldCheck, Store, User, Sparkles } from "lucide-react";
import { GoodyMascot } from "./goodagain-logo";

type AccountRole = "customer" | "merchant";

export function SiteNav({
  user,
}: {
  user: { email: string; role: AccountRole } | null;
}) {
  const pathname = usePathname();

  const links =
    user?.role === "merchant"
      ? [{ href: "/dashboard", label: "Dashboard", icon: Store }]
      : [
          { href: "/", label: "Explore", icon: Compass },
          { href: "/safety", label: "AI Safety", icon: ShieldCheck },
        ];
  const accountHref = user?.role === "merchant" ? "/dashboard" : "/account";
  const accountLabel = user?.role === "merchant" ? "My shop" : "My orders";

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 rounded-full border border-[#dce8dd] bg-white/85 px-3 py-2 shadow-[0_10px_30px_-12px_rgba(22,121,76,0.18)] backdrop-blur-md sm:px-5 sm:py-2.5">
          <Link href="/" className="group flex items-center gap-2.5 pl-1">
            <GoodyMascot
              size={36}
              className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display text-xl font-bold tracking-tight text-[#16794c]">
                SnapBite
              </span>
              <span className="hidden text-[10px] font-bold uppercase tracking-wider text-[#5e7366] sm:block">
                fresh rescue market
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1.5 sm:flex">
            {links.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition-all ${
                    active
                      ? "bg-[#e2f8ea] text-[#0e5836] shadow-xs"
                      : "text-[#4e6357] hover:bg-[#f3faf4] hover:text-[#172b21]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Link
                href={accountHref}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-bold transition-all ${
                  pathname.startsWith(accountHref)
                    ? "border-[#16794c] bg-[#16794c] text-white"
                    : "border-[#dce8dd] bg-[#f6fbf7] text-[#172b21] hover:border-[#b7d6bc] hover:bg-[#e9f7ed]"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#c8f568] text-xs font-extrabold text-[#172b21]">
                  {(user.email[0] || "U").toUpperCase()}
                </span>
                <span className="hidden sm:inline">{accountLabel}</span>
              </Link>
            ) : (
              <Link href="/login" className="btn px-4 py-2 text-sm">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile PWA Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-3xl border border-[#dce8dd] bg-white/92 px-2 py-1.5 shadow-[0_14px_34px_-10px_rgba(23,43,33,0.22)] backdrop-blur-md sm:hidden"
      >
        {[
          ...links,
          {
            href: user ? accountHref : "/login",
            label: user ? accountLabel : "Sign in",
            icon: User,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition-colors ${
                active
                  ? "bg-[#e2f8ea] text-[#16794c]"
                  : "text-[#5e7366] hover:text-[#172b21]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
