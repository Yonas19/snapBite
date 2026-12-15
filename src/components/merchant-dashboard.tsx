"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Bell,
  HeartHandshake,
  Send,
  Package,
  ClipboardList,
  Sparkles,
  CheckCircle2,
  Clock,
  ChefHat,
  Copy,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/lib/types";

const TABS = [
  { id: "products", label: "Listings", icon: Package },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "donations", label: "Donations", icon: HeartHandshake },
  { id: "telegram", label: "Telegram Bot", icon: Send },
] as const;

const CATEGORIES = [
  "Prepared Food",
  "Bakery",
  "Groceries",
  "Drinks",
  "Dairy",
  "Snacks",
  "Other",
];

const STATUS_STYLE: Record<string, string> = {
  pending: "pill-butter",
  accepted: "pill",
  preparing: "pill-peach",
  ready: "pill-lime",
  completed: "pill",
  cancelled: "bg-[#ffe5e5] text-[#a13d32]",
};

export function MerchantDashboard({
  products,
  orders,
  userId,
}: {
  products: Product[];
  orders: any[];
  userId: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("products");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "Prepared Food",
    original_price: "",
    discount_percent: "30",
    quantity: "1",
    image_url: "",
    expires_at: "",
  });

  useEffect(() => {
    const s = createClient();
    const channel = s
      .channel("merchant-orders-" + userId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: "merchant_id=eq." + userId,
        },
        () => {
          setMsg("New order received!");
          router.refresh();
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("New SnapBite order", {
              body: "A customer has placed an order.",
            });
          }
          try {
            const Ctx =
              window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.frequency.value = 880;
              gain.gain.value = 0.08;
              osc.start();
              osc.stop(ctx.currentTime + 0.25);
            }
          } catch {}
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_items",
        },
        () => router.refresh()
      )
      .subscribe();

    return () => {
      s.removeChannel(channel);
    };
  }, [router, userId]);

  const orig = Number(form.original_price) || 0;
  const disc = Math.min(99, Math.max(0, Number(form.discount_percent) || 0));
  const previewPrice = orig > 0 ? (orig * (1 - disc / 100)).toFixed(2) : "0.00";

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const original = Number(form.original_price);
    const discount = Number(form.discount_percent);
    if (original <= 0 || discount < 0 || discount > 99) {
      setMsg("Enter a valid price and discount.");
      return;
    }
    setBusy(true);
    const s = createClient();
    const { error } = await s.from("products").insert({
      ...form,
      merchant_id: userId,
      original_price: original,
      discount_percent: discount,
      discounted_price: Number((original * (1 - discount / 100)).toFixed(2)),
      quantity: Number(form.quantity),
      expires_at: form.expires_at || null,
    });
    if (error) {
      setMsg(error.message);
      setBusy(false);
      return;
    }
    location.reload();
  }

  async function status(id: string, next: string) {
    const s = createClient();
    const { error } = await s
      .from("orders")
      .update({ status: next })
      .eq("id", id);
    if (error) setMsg(error.message);
    else location.reload();
  }

  async function donation(p: Product) {
    const s = createClient();
    const { error } = await s.from("donations").insert({
      merchant_id: userId,
      product_id: p.id,
      quantity: p.quantity,
      status: "available",
    });
    setMsg(
      error
        ? "Donation failed: " + error.message
        : `Donation listing created for "${p.name}".`
    );
  }

  return (
    <>
      {/* Cute Segmented Tab Bar */}
      <div className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition-all ${
                active
                  ? "border-[#16794c] bg-[#16794c] text-white shadow-[0_6px_16px_-6px_rgba(22,121,76,0.5)]"
                  : "border-[#e3ece4] bg-white text-[#4e6357] hover:border-[#b9d9be] hover:bg-[#f3faf4]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
              {t.id === "orders" && orders.length > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                    active
                      ? "bg-[#c8f568] text-[#172b21]"
                      : "bg-[#e2f8ea] text-[#16794c]"
                  }`}
                >
                  {orders.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {msg && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-2xl border border-[#b9e2c3] bg-[#e9f9ef] px-4 py-3 text-sm font-bold text-[#0e5836]"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {tab === "products" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr]">
          {/* Add Listing Card */}
          <div className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#172b21]">
                Add a fresh listing
              </h2>
              <span className="pill pill-lime">New drop</span>
            </div>

            <form className="space-y-3.5" onSubmit={add}>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                  Product name
                </label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Artisanal Sourdough & Pastry Box"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                  Description
                </label>
                <input
                  className="input"
                  placeholder="What's inside? Any pickup notes?"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Original price (AED)
                  </label>
                  <input
                    className="input"
                    required
                    type="number"
                    step="0.01"
                    min="0.5"
                    placeholder="40"
                    value={form.original_price}
                    onChange={(e) =>
                      setForm({ ...form, original_price: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Discount %
                  </label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="99"
                    value={form.discount_percent}
                    onChange={(e) =>
                      setForm({ ...form, discount_percent: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Live Discount Preview */}
              <div className="flex items-center justify-between rounded-2xl border border-[#dce8dd] bg-[#f4fbf5] px-4 py-2.5 text-sm">
                <span className="font-semibold text-[#5e7366]">
                  Customer pays
                </span>
                <span className="font-display text-xl font-bold text-[#16794c]">
                  AED {previewPrice}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Quantity
                  </label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Category
                  </label>
                  <select
                    className="input"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    {CATEGORIES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Image URL (optional)
                  </label>
                  <input
                    className="input"
                    placeholder="https://..."
                    value={form.image_url}
                    onChange={(e) =>
                      setForm({ ...form, image_url: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                    Best before (optional)
                  </label>
                  <input
                    className="input"
                    type="date"
                    value={form.expires_at}
                    onChange={(e) =>
                      setForm({ ...form, expires_at: e.target.value })
                    }
                  />
                </div>
              </div>

              <button className="btn w-full py-3" disabled={busy}>
                <Plus className="h-4 w-4" />
                <span>{busy ? "Publishing..." : "Publish listing"}</span>
              </button>
            </form>
          </div>

          {/* Existing Listings */}
          <div className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#172b21]">
                Your listings
              </h2>
              <span className="pill">{products.length} total</span>
            </div>

            {!products.length ? (
              <div className="rounded-3xl border border-dashed border-[#cce0cf] bg-[#f7fbf7] px-6 py-12 text-center">
                <p className="font-display text-lg font-bold text-[#172b21]">
                  No products yet
                </p>
                <p className="mt-1 text-sm text-[#5e7366]">
                  Publish your first surplus meal or grocery bag using the form!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#e3ece4] bg-[#fcfefc] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="pill pill-peach">
                          -{Math.round(Number(p.discount_percent))}%
                        </span>
                        <span className="rounded-full bg-[#edf3ee] px-2.5 py-0.5 text-xs font-bold text-[#354c3f]">
                          {p.category}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate font-display text-lg font-bold text-[#172b21]">
                        {p.name}
                      </h3>
                      <p className="text-sm font-semibold text-[#5e7366]">
                        <span className="text-[#16794c]">
                          AED {Number(p.discounted_price).toFixed(2)}
                        </span>{" "}
                        · {p.quantity} available
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn secondary shrink-0 px-3.5 py-2 text-xs"
                      onClick={() => donation(p)}
                    >
                      <HeartHandshake className="h-3.5 w-3.5 text-[#ff7b54]" />
                      <span>Offer as donation</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="card p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#172b21]">
                Incoming orders
              </h2>
              <p className="text-sm text-[#5e7366]">
                Update status as you pack and hand over each pickup bag.
              </p>
            </div>
            <button
              type="button"
              className="btn secondary text-xs sm:text-sm"
              onClick={() => {
                if ("Notification" in window) Notification.requestPermission();
              }}
            >
              <Bell className="h-4 w-4 text-[#16794c]" />
              <span>Enable browser alerts</span>
            </button>
          </div>

          {!orders.length ? (
            <div className="rounded-3xl border border-dashed border-[#cce0cf] bg-[#f7fbf7] px-6 py-12 text-center">
              <p className="font-display text-lg font-bold text-[#172b21]">
                No incoming orders yet
              </p>
              <p className="mt-1 text-sm text-[#5e7366]">
                When a customer reserves a listing, it appears here in real
                time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => {
                const itemNames = (o.order_items ?? [])
                  .map(
                    (it: any) =>
                      `${it.products?.name ?? "SnapBite listing"} × ${it.quantity}`
                  )
                  .filter(Boolean)
                  .join(", ");
                const badgeClass = STATUS_STYLE[o.status] ?? "pill";

                return (
                  <div
                    key={o.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e3ece4] bg-[#fcfefc] p-4 md:flex-row md:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`pill capitalize ${badgeClass}`}>
                          {o.status}
                        </span>
                        <span className="font-mono-code rounded-full bg-[#edf3ee] px-2.5 py-0.5 text-xs font-bold text-[#172b21]">
                          Code: {o.pickup_code}
                        </span>
                        <span className="text-xs font-bold text-[#5e7366]">
                          #{o.id.slice(0, 8)}
                        </span>
                      </div>

                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#172b21]">
                        {itemNames || `Order #${o.id.slice(0, 8)}`}
                      </h3>

                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5e7366]">
                        <span className="font-bold text-[#16794c]">
                          AED {Number(o.total).toFixed(2)}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(o.created_at).toLocaleString()}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="btn secondary px-3.5 py-2 text-xs"
                        onClick={() => status(o.id, "preparing")}
                      >
                        <ChefHat className="h-3.5 w-3.5 text-[#ff7b54]" />
                        <span>Preparing</span>
                      </button>
                      <button
                        type="button"
                        className="btn px-3.5 py-2 text-xs"
                        onClick={() => status(o.id, "ready")}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Ready</span>
                      </button>
                      <button
                        type="button"
                        className="btn secondary px-3.5 py-2 text-xs"
                        onClick={() => status(o.id, "completed")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16794c]" />
                        <span>Complete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "donations" && (
        <div className="card p-6 sm:p-8">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ffeae2] text-[#d9532f]">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#172b21]">
            Food donations
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5e7366]">
            Use <strong className="text-[#172b21]">“Offer as donation”</strong>{" "}
            on any active listing in your Listings tab to mark surplus food
            available for community donation. Always coordinate safe handling and
            collection timing directly with the recipient before handover.
          </p>
        </div>
      )}

      {tab === "telegram" && (
        <div className="card p-6 sm:p-8">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e3f4ff] text-[#1d6fa5]">
            <Send className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#172b21]">
            Connect Telegram alerts
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5e7366]">
            Receive instant Telegram notifications whenever a customer reserves
            a pickup bag from your shop.
          </p>

          <div className="mt-5 space-y-3 rounded-2xl border border-[#e3ece4] bg-[#f7fbf7] p-4 text-sm">
            <p className="font-bold text-[#172b21]">Quick setup steps:</p>
            <ol className="list-inside list-decimal space-y-1.5 text-[#4e6357]">
              <li>
                Open your SnapBite Telegram bot and send{" "}
                <code className="font-mono-code rounded bg-white px-2 py-0.5 font-bold text-[#16794c]">
                  /start
                </code>
              </li>
              <li>Send the link command with your merchant account email:</li>
            </ol>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#dce8dd] bg-white px-3.5 py-2.5">
              <code className="font-mono-code text-xs font-bold text-[#172b21]">
                /link YOUR_ACCOUNT_EMAIL
              </code>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e2f8ea] px-3 py-1 text-xs font-bold text-[#16794c]"
                onClick={() => {
                  navigator.clipboard?.writeText("/link YOUR_ACCOUNT_EMAIL");
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
