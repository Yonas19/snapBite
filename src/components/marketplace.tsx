"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  QrCode,
  Sparkles,
  Store,
  Calendar,
  ShieldCheck,
  ArrowUpDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/lib/types";
import { GoodyMascot } from "./goodagain-logo";

const CATEGORY_META: Record<
  string,
  { emoji: string; bg: string; accent: string }
> = {
  All: { emoji: "✨", bg: "from-[#e2f8ea] to-[#f4fbf5]", accent: "#16794c" },
  "Prepared Food": {
    emoji: "🍱",
    bg: "from-[#ffeae2] to-[#fff5ef]",
    accent: "#d9532f",
  },
  Bakery: {
    emoji: "🥐",
    bg: "from-[#fff3cc] to-[#fffaf0]",
    accent: "#a86b00",
  },
  Groceries: {
    emoji: "🥑",
    bg: "from-[#e2f8ea] to-[#f2fcf5]",
    accent: "#16794c",
  },
  Drinks: {
    emoji: "🧋",
    bg: "from-[#e3f4ff] to-[#f2faff]",
    accent: "#1d6fa5",
  },
  Dairy: {
    emoji: "🧀",
    bg: "from-[#fff6d6] to-[#fffdf2]",
    accent: "#9c6d00",
  },
  Snacks: {
    emoji: "🍪",
    bg: "from-[#ffe6f0] to-[#fff5f9]",
    accent: "#b82e66",
  },
  Other: {
    emoji: "🧺",
    bg: "from-[#ede9fe] to-[#f7f5ff]",
    accent: "#5b3cc4",
  },
};

const CATEGORIES = Object.keys(CATEGORY_META);

type SortOption = "newest" | "discount" | "price";

export function Marketplace({
  products,
  signedIn,
}: {
  products: Product[];
  signedIn: boolean;
}) {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const router = useRouter();

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = products.filter((p) => {
      const catMatch = category === "All" || p.category === category;
      if (!catMatch) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        (p.description?.toLowerCase().includes(query) ?? false) ||
        (p.merchant?.business_name?.toLowerCase().includes(query) ?? false)
      );
    });

    if (sortBy === "discount") {
      return [...filtered].sort(
        (a, b) => Number(b.discount_percent) - Number(a.discount_percent)
      );
    }
    if (sortBy === "price") {
      return [...filtered].sort(
        (a, b) => Number(a.discounted_price) - Number(b.discounted_price)
      );
    }
    return filtered;
  }, [products, category, search, sortBy]);

  async function order(p: Product) {
    if (p.id.startsWith("sample-")) {
      setNotice(
        "This is a sample preview listing. Sign in as a merchant (or post via the Telegram bot) to reserve live listings!"
      );
      return;
    }
    if (!signedIn) {
      router.push("/login");
      return;
    }
    setBusy(p.id);
    setNotice("");
    const supabase = createClient();
    const { data, error } = await supabase
      .from("orders")
      .insert({
        merchant_id: p.merchant_id,
        total: p.discounted_price,
        status: "pending",
      })
      .select("id,pickup_code")
      .single();

    if (error) {
      setNotice(error.message);
      setBusy(null);
      return;
    }

    const { error: itemError } = await supabase.from("order_items").insert({
      order_id: data.id,
      product_id: p.id,
      quantity: 1,
      unit_price: p.discounted_price,
    });

    if (itemError) {
      setNotice(itemError.message);
      setBusy(null);
      return;
    }

    let notificationFailed = false;
    try {
      const response = await fetch("/api/orders/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: data.id }),
      });
      const notification = await response.json().catch(() => null);
      notificationFailed =
        !response.ok || notification?.telegramNotified === false;
    } catch {
      notificationFailed = true;
    }

    router.push(
      `/orders/${data.id}${notificationFailed ? "?telegram=failed" : ""}`
    );
    setBusy(null);
  }

  return (
    <section id="explore" className="scroll-mt-24">
      {/* Header + Search + Sort Bar */}
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#172b21] sm:text-3xl">
            Available near you
          </h2>
          <p className="mt-0.5 text-sm font-medium text-[#5e7366]">
            Tap any surprise or item to reserve & grab your pickup QR code.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5e7366]" />
            <input
              className="input py-2.5 pr-9 pl-10 text-sm font-medium"
              placeholder="Search pastries, bowls, shops..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#5e7366] hover:bg-[#edf5ee] hover:text-[#172b21]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="relative">
            <ArrowUpDown className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5e7366]" />
            <select
              aria-label="Sort listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="input cursor-pointer py-2.5 pr-8 pl-9 text-sm font-bold"
            >
              <option value="newest">Freshly added</option>
              <option value="discount">Biggest % off</option>
              <option value="price">Lowest price</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cute Category Filter Pills */}
      <div className="mb-6 flex flex-wrap items-center gap-2 pb-1">
        {CATEGORIES.map((c) => {
          const meta = CATEGORY_META[c] ?? CATEGORY_META.Other;
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition-all duration-200 ${
                active
                  ? "border-[#16794c] bg-[#16794c] text-white shadow-[0_6px_16px_-6px_rgba(22,121,76,0.5)]"
                  : "border-[#e3ece4] bg-white text-[#354c3f] hover:border-[#b9d9be] hover:bg-[#f3faf4]"
              }`}
            >
              <span aria-hidden="true">{meta.emoji}</span>
              <span>{c}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#f5c2b8] bg-[#fff0ec] px-4 py-3 text-sm font-semibold text-[#a13d32]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="rounded-full p-1 hover:bg-[#ffe1d8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-14 text-center">
          <GoodyMascot size={62} className="animate-float mb-4" />
          <h3 className="font-display text-2xl font-bold text-[#172b21]">
            No fresh finds match that yet
          </h3>
          <p className="mt-1.5 max-w-md text-sm font-medium text-[#5e7366]">
            Try switching categories or clearing your search — new local drops
            pop up throughout the day!
          </p>
          {(category !== "All" || search) && (
            <button
              type="button"
              className="btn secondary mt-5"
              onClick={() => {
                setCategory("All");
                setSearch("");
              }}
            >
              Show all listings
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => {
            const meta = CATEGORY_META[p.category] ?? CATEGORY_META.Other;
            const savings = Math.max(
              0,
              Number(p.original_price) - Number(p.discounted_price)
            );
            const lowStock = p.quantity <= 2;

            return (
              <article
                key={p.id}
                className="card card-interactive group flex flex-col justify-between p-4"
              >
                <div>
                  {/* Image or cute category artwork */}
                  <div className="relative overflow-hidden rounded-[20px]">
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className={`flex h-44 w-full flex-col items-center justify-center bg-gradient-to-br ${meta.bg}`}
                      >
                        <span className="text-6xl drop-shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                          {meta.emoji}
                        </span>
                        <span
                          className="mt-2 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide uppercase"
                          style={{ color: meta.accent }}
                        >
                          {p.category}
                        </span>
                      </div>
                    )}

                    {/* Floating discount sticker */}
                    <span className="pill pill-peach absolute top-3 left-3 -rotate-2 border border-white/70 shadow-sm">
                      <Sparkles className="h-3 w-3" />
                      {Math.round(Number(p.discount_percent))}% OFF
                    </span>

                    {/* Stock badge */}
                    <span
                      className={`absolute top-3 right-3 rounded-full border px-2.5 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-xs ${
                        lowStock
                          ? "border-[#ffd57e] bg-[#fff3c4]/95 text-[#7a5200]"
                          : "border-white/80 bg-white/90 text-[#172b21]"
                      }`}
                    >
                      {lowStock ? `Only ${p.quantity} left!` : `${p.quantity} left`}
                    </span>
                  </div>

                  {/* Merchant + Category */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 text-xs font-bold text-[#5e7366]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Store className="h-3.5 w-3.5 shrink-0 text-[#16794c]" />
                      <span className="truncate">
                        {p.merchant?.business_name ?? "Local neighborhood shop"}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#f3faf4] px-2.5 py-0.5 text-[11px] font-bold text-[#16794c]">
                      {meta.emoji} {p.category}
                    </span>
                  </div>

                  {/* Title & description */}
                  <h3 className="mt-2 font-display text-xl font-bold leading-snug text-[#172b21]">
                    {p.name}
                  </h3>
                  {p.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-[#5e7366]">
                      {p.description}
                    </p>
                  )}

                  {/* Price row */}
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-[#f7fbf7] px-3.5 py-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-2xl font-bold text-[#16794c]">
                        AED {Number(p.discounted_price).toFixed(2)}
                      </span>
                      <s className="text-xs font-semibold text-[#7b8e82]">
                        AED {Number(p.original_price).toFixed(2)}
                      </s>
                    </div>
                    {savings > 0 && (
                      <span className="rounded-full bg-[#c8f568] px-2.5 py-0.5 text-[11px] font-extrabold text-[#172b21]">
                        Save AED {savings.toFixed(0)}
                      </span>
                    )}
                  </div>

                  {p.expires_at && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5e7366]">
                      <Calendar className="h-3.5 w-3.5 text-[#ff7b54]" />
                      <span>
                        Best before{" "}
                        {new Date(p.expires_at).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-4 space-y-2.5 pt-2">
                  <button
                    type="button"
                    className="btn w-full py-3"
                    disabled={busy === p.id || p.quantity < 1}
                    onClick={() => order(p)}
                  >
                    <QrCode className="h-4 w-4" />
                    <span>
                      {busy === p.id
                        ? "Reserving your bag..."
                        : "Reserve & get pickup QR"}
                    </span>
                  </button>

                  <Link
                    href={`/safety?product=${encodeURIComponent(p.name)}`}
                    className="flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-bold text-[#5e7366] transition-colors hover:bg-[#f3faf4] hover:text-[#16794c]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Ask AI about food safety →</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
