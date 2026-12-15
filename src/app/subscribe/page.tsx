"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  Store,
  ShieldAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GoodyMascot } from "@/components/goodagain-logo";

const FEATURES = [
  "Unlimited surplus product & discount listings",
  "Live merchant order & QR pickup dashboard",
  "Instant Telegram new-order alerts",
  "Sales overview & community food donations",
];

export default function Subscribe() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();

  async function start() {
    setBusy(true);
    setMsg("");
    const {
      data: { user },
    } = await createClient().auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    const r = await fetch("/api/subscription/demo", { method: "POST" });
    const d = await r.json();
    if (!r.ok) {
      setMsg(d.error || "Could not activate demo");
      setBusy(false);
      return;
    }
    setMsg("Demo subscription active for 30 days.");
    setBusy(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="shell max-w-[620px]">
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#dce8dd] bg-white px-3.5 py-2 text-xs font-bold text-[#4e6357] hover:bg-[#f3faf4] hover:text-[#172b21]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to marketplace</span>
        </Link>
        <Link href="/" className="flex items-center gap-2">
          <GoodyMascot size={30} />
          <span className="font-display text-lg font-bold text-[#16794c]">
            GoodAgain
          </span>
        </Link>
      </div>

      <article className="card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#c8f568]/35 blur-2xl"
        />

        <div className="relative">
          <span className="pill pill-lime mb-3">
            <Store className="h-3.5 w-3.5" />
            MERCHANT PLAN
          </span>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#172b21] sm:text-4xl">
            Keep good food moving.
          </h1>
          <p className="mt-2 text-sm font-medium text-[#5e7366] sm:text-base">
            A simple monthly workspace for restaurants, bakeries, and local
            grocery shops.
          </p>

          <div className="mt-6 rounded-3xl border-2 border-[#c8f568] bg-gradient-to-br from-[#f6fcf7] to-[#ffffff] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-lg font-bold text-[#172b21]">
                Demo starter plan
              </span>
              <span className="pill pill-peach">No card needed</span>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-bold text-[#16794c]">
                AED 0
              </span>
              <span className="text-sm font-bold text-[#5e7366]">
                / 30 days
              </span>
            </div>

            <ul className="mt-5 space-y-2.5">
              {FEATURES.map((feat) => (
                <li
                  key={feat}
                  className="flex items-center gap-2.5 text-sm font-semibold text-[#172b21]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16794c]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#ffe2c7] bg-[#fff7ef] px-4 py-3 text-xs font-medium text-[#7b491c]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff7b54]" />
            <span>
              Demo mode only. No card is charged. Production billing requires a
              payment provider and verified subscription webhooks.
            </span>
          </div>

          <button
            type="button"
            className="btn mt-5 w-full py-3.5 text-base"
            disabled={busy}
            onClick={start}
          >
            <Sparkles className="h-4 w-4" />
            <span>{busy ? "Activating..." : "Start 30-day demo"}</span>
          </button>

          {msg && (
            <p
              role="status"
              className="mt-3 text-center text-sm font-bold text-[#16794c]"
            >
              {msg}
            </p>
          )}
        </div>
      </article>
    </main>
  );
}
