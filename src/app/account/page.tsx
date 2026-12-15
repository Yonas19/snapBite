import Link from "next/link";
import { redirect } from "next/navigation";
import {
  QrCode,
  Sparkles,
  ShoppingBag,
  ArrowRight,
  Clock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SignOut } from "@/components/sign-out";
import { SiteNav } from "@/components/site-nav";
import { GoodyMascot } from "@/components/goodagain-logo";

const STATUS_BADGE: Record<string, string> = {
  pending: "pill-butter",
  accepted: "pill",
  preparing: "pill-peach",
  ready: "pill-lime",
  completed: "pill",
  cancelled: "bg-[#ffe5e5] text-[#a13d32]",
};

export default async function Account() {
  const s = await createClient();
  const {
    data: { user },
  } = await s.auth.getUser();
  if (!user) redirect("/login");
  if (user.user_metadata?.role === "merchant") redirect("/dashboard");

  const { data: profile, error: profileError } = await s
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError) {
    console.error("Account profile lookup failed", {
      code: profileError.code,
      message: profileError.message,
    });
    return (
      <main className="shell flex min-h-[70vh] items-center justify-center">
        <section className="card max-w-xl p-6 text-center sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#172b21]">
            We couldn&apos;t verify your account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5e7366]">
            SnapBite couldn&apos;t confirm your account type, so it can&apos;t
            safely show your order history. Please sign in again or ask the
            administrator to check profile permissions.
          </p>
          <Link href="/login" className="btn mt-5">
            Return to sign in
          </Link>
        </section>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="shell flex min-h-[70vh] items-center justify-center">
        <section className="card max-w-xl p-6 text-center sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#172b21]">
            Your account profile is missing
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5e7366]">
            Please sign in again. If this message continues, ask the
            administrator to check account setup.
          </p>
          <Link href="/login" className="btn mt-5">
            Return to sign in
          </Link>
        </section>
      </main>
    );
  }

  if (profile?.role === "merchant") redirect("/dashboard");

  const { data: orders } = await s
    .from("orders")
    .select("*, order_items(*, products(name))")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <>
      <SiteNav user={{ email: user.email ?? "", role: "customer" }} />

      <main className="shell max-w-[900px]">
        {/* Cute Profile Card */}
        <section className="card relative mb-6 overflow-hidden p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#c8f568]/30 blur-2xl"
          />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <GoodyMascot size={64} className="shrink-0" />
              <div>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="pill pill-lime uppercase">
                    <Sparkles className="h-3 w-3" />
                    {profile.role}
                  </span>
                  {profile.business_name && (
                    <span className="pill">{profile.business_name}</span>
                  )}
                </div>
                <h1 className="font-display text-2xl font-bold text-[#172b21] sm:text-3xl">
                  {profile.full_name || "My SnapBite Account"}
                </h1>
                <p className="text-sm font-medium text-[#5e7366]">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <SignOut />
            </div>
          </div>
        </section>

        {/* Recent Reservations */}
        <section className="card p-6 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#172b21]">
                Your pickup tickets
              </h2>
              <p className="text-sm font-medium text-[#5e7366]">
                Open any reservation to show its QR code at the counter.
              </p>
            </div>
            <Link href="/" className="btn secondary text-xs sm:text-sm">
              <ShoppingBag className="h-4 w-4 text-[#16794c]" />
              <span>Find more food</span>
            </Link>
          </div>

          {!orders || orders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cce0cf] bg-[#f7fbf7] px-6 py-10 text-center">
              <p className="font-display text-xl font-bold text-[#172b21]">
                No reservations yet!
              </p>
              <p className="mt-1 text-sm text-[#5e7366]">
                Your rescued meals and pickup QR passes will appear right here.
              </p>
              <Link href="/" className="btn mt-4">
                <span>Explore fresh drops</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((o: any) => {
                const itemName =
                  o.order_items?.[0]?.products?.name ??
                  `Order #${o.id.slice(0, 8)}`;
                const badgeClass = STATUS_BADGE[o.status] ?? "pill";

                return (
                  <Link
                    key={o.id}
                    href={`/orders/${o.id}`}
                    className="group flex flex-col justify-between gap-3 rounded-2xl border border-[#e3ece4] bg-[#fcfefc] p-4 transition-all hover:border-[#a7d7b1] hover:bg-[#f3faf5] sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`pill capitalize ${badgeClass}`}>
                          {o.status}
                        </span>
                        <span className="font-mono-code rounded-full bg-[#edf3ee] px-2.5 py-0.5 text-xs font-bold text-[#172b21]">
                          Code: {o.pickup_code}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#172b21]">
                        {itemName}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#5e7366]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{new Date(o.created_at).toLocaleString()}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="font-display text-xl font-bold text-[#16794c]">
                        AED {Number(o.total).toFixed(2)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16794c] px-3.5 py-2 text-xs font-bold text-white transition-transform group-hover:translate-x-0.5">
                        <QrCode className="h-3.5 w-3.5" />
                        <span>View QR</span>
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
