import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  ShieldAlert,
  Ticket,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/site-nav";
import { GoodyMascot } from "@/components/goodagain-logo";

const STEPS = [
  { key: "pending", label: "Reserved" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Collected" },
];

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ telegram?: string }>;
}) {
  const { id } = await params;
  const { telegram } = await searchParams;
  const s = await createClient();
  const {
    data: { user },
  } = await s.auth.getUser();
  if (!user) redirect("/login");

  const { data: o } = await s
    .from("orders")
    .select("*,order_items(*,products(name))")
    .eq("id", id)
    .eq("customer_id", user.id)
    .single();

  if (!o) notFound();

  const qr = await QRCode.toDataURL(
    JSON.stringify({ orderId: o.id, code: o.pickup_code }),
    {
      width: 320,
      margin: 2,
      color: { dark: "#172b21", light: "#ffffff" },
    }
  );

  const currentIdx = Math.max(
    0,
    STEPS.findIndex((st) => st.key === o.status)
  );
  const itemNames = (o.order_items ?? [])
    .map((it: any) => it.products?.name)
    .filter(Boolean);

  return (
    <>
      <SiteNav user={{ email: user.email ?? "", role: "customer" }} />

      <main className="shell max-w-[580px]">
        {telegram === "failed" && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-[#f5c2b8] bg-[#fff0ec] px-4 py-3 text-sm font-semibold text-[#a13d32]"
          >
            Your order is saved, but the shop could not be notified on
            Telegram. Please contact the shop before pickup.
          </div>
        )}
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dce8dd] bg-white px-3.5 py-2 text-xs font-bold text-[#4e6357] hover:bg-[#f3faf4] hover:text-[#172b21]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>My tickets</span>
          </Link>
          <span className="pill pill-lime">
            <Ticket className="h-3.5 w-3.5" />
            Order #{o.id.slice(0, 8)}
          </span>
        </div>

        {/* Cute Perforated Pickup Ticket Card */}
        <article className="overflow-hidden rounded-[32px] border-2 border-[#dce8dd] bg-white shadow-[0_20px_50px_-20px_rgba(22,121,76,0.28)]">
          {/* Ticket Top Banner */}
          <div className="bg-gradient-to-r from-[#16794c] to-[#1e915c] px-6 py-6 text-center text-white">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#d9ffb3]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Order {o.status}</span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Show this QR at pickup
            </h1>
            {itemNames.length > 0 && (
              <p className="mt-1 text-sm font-semibold text-[#e2f8ea]">
                {itemNames.join(" · ")}
              </p>
            )}
          </div>

          {/* Status Stepper */}
          <div className="border-b border-[#edf3ee] bg-[#f8fcf9] px-5 py-4">
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((step, i) => {
                const done = i <= currentIdx && o.status !== "cancelled";
                return (
                  <div key={step.key} className="flex flex-col items-center">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                        done
                          ? "bg-[#16794c] text-white"
                          : "bg-[#e3ece4] text-[#6d8275]"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </div>
                    <span
                      className={`mt-1 text-[11px] font-bold ${
                        done ? "text-[#16794c]" : "text-[#7a8d81]"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* QR Body */}
          <div className="px-6 py-7 text-center">
            <div className="mx-auto inline-block rounded-[28px] border-2 border-[#c8f568] bg-white p-4 shadow-[0_12px_28px_-14px_rgba(22,121,76,0.25)]">
              <img
                src={qr}
                alt="Order pickup QR code"
                width={220}
                height={220}
                className="mx-auto rounded-2xl"
              />
            </div>

            <div className="mt-5">
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-[#5e7366]">
                Pickup Code
              </span>
              <div className="font-mono-code mt-1.5 inline-flex items-center gap-2 rounded-2xl border-2 border-dashed border-[#a7d7b1] bg-[#f3faf4] px-5 py-2.5 text-2xl font-bold tracking-widest text-[#172b21]">
                {o.pickup_code}
              </div>
            </div>
          </div>

          {/* Ticket Tear Line */}
          <div className="relative flex items-center">
            <div className="-ml-3 h-6 w-6 rounded-full border-r-2 border-[#dce8dd] bg-[#fffbf4]" />
            <div className="w-full border-t-2 border-dashed border-[#dce8dd]" />
            <div className="-mr-3 h-6 w-6 rounded-full border-l-2 border-[#dce8dd] bg-[#fffbf4]" />
          </div>

          {/* Ticket Footer */}
          <div className="space-y-4 bg-[#fcfefc] px-6 py-5">
            <div className="flex items-center justify-between rounded-2xl bg-[#f3faf4] px-4 py-3">
              <span className="text-sm font-bold text-[#5e7366]">
                Total reserved
              </span>
              <span className="font-display text-2xl font-bold text-[#16794c]">
                AED {Number(o.total).toFixed(2)}
              </span>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-[#ffe2c7] bg-[#fff7ef] px-4 py-3 text-left text-xs font-medium text-[#7b491c]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff7b54]" />
              <span>
                The merchant verifies your QR code and marks your order as
                collected. Keep this ticket private and do not share it
                publicly.
              </span>
            </div>

            <div className="flex items-center justify-center gap-3 pt-1">
              <GoodyMascot size={28} />
              <Link href="/" className="btn secondary text-sm">
                Discover more fresh finds
              </Link>
            </div>
          </div>
        </article>
      </main>
    </>
  );
}
