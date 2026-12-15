import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Marketplace } from "@/components/marketplace";
import { SiteNav } from "@/components/site-nav";
import { GoodyMascot } from "@/components/goodagain-logo";
import { SAMPLE_PRODUCTS } from "@/lib/sample-products";
import { Sparkles, QrCode, Leaf, Store, ArrowRight, HeartHandshake } from "lucide-react";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let role: "customer" | "merchant" = "customer";
  if (user?.user_metadata?.role === "merchant") redirect("/dashboard");
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("Homepage profile lookup failed", {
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
              To protect your shop dashboard, SnapBite couldn&apos;t confirm
              whether this account is a Food Lover or a Shop / Cafe. Please sign
              in again, or ask the administrator to check the profile permissions
              and role setup.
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
              Your account is still being set up
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5e7366]">
              We couldn&apos;t find a SnapBite profile for this sign-in. Please
              sign in again or contact support if this keeps happening.
            </p>
            <Link href="/login" className="btn mt-5">
              Return to sign in
            </Link>
          </section>
        </main>
      );
    }

    if (profile.role === "merchant") {
      role = "merchant";
      redirect("/dashboard");
    }
  }

  const { data: dbProducts, error: productsError } = await supabase
    .from("products")
    .select("*")
    .eq("is_active", true)
    .gt("quantity", 0)
    .order("created_at", { ascending: false })
    .limit(100);

  if (productsError) {
    console.error("Marketplace products query failed", {
      code: productsError.code,
      message: productsError.message,
    });
  }

  const products =
    dbProducts && dbProducts.length > 0 ? dbProducts : SAMPLE_PRODUCTS;
  const liveCount = products.length;

  return (
    <>
      <SiteNav user={user ? { email: user.email ?? "", role } : null} />

      <main className="shell">
        {/* Cute Fresh Hero Section */}
        <section className="relative mb-10 overflow-hidden rounded-[34px] border border-[#dce8dd] bg-gradient-to-br from-[#ffffff] via-[#f4fbf5] to-[#fff4eb] p-6 shadow-[0_18px_46px_-20px_rgba(22,121,76,0.22)] sm:p-10">
          {/* Soft decorative background blobs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[#c8f568]/35 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-[#ff7b54]/15 blur-2xl"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_0.95fr]">
            <div>
              <div className="mb-4 inline-flex flex-wrap items-center gap-2">
                <span className="pill pill-lime">
                  <Sparkles className="h-3.5 w-3.5" />
                  GOOD FOOD. LESS WASTE.
                </span>
                {liveCount > 0 && (
                  <span className="pill">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#16794c]" />
                    {liveCount} fresh {liveCount === 1 ? "drop" : "drops"} live now
                  </span>
                )}
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-[#172b21] sm:text-5xl lg:text-[54px]">
                Great finds.{" "}
                <span className="relative inline-block">
                  <span className="relative z-10">Cute prices.</span>
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-1 left-0 z-0 h-3.5 -rotate-1 rounded-full bg-[#c8f568]"
                  />
                </span>{" "}
                <br />
                Zero good food wasted.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5e7366] sm:text-lg">
                Rescue freshly made meals, artisan pastries, drinks, and everyday
                groceries from neighborhood shops at sweet surplus prices.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href="#explore" className="btn px-6 py-3 text-sm sm:text-base">
                  <span>Browse fresh drops</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/subscribe"
                  className="btn secondary px-5 py-3 text-sm sm:text-base"
                >
                  <Store className="h-4 w-4 text-[#16794c]" />
                  <span>List surplus as a shop</span>
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-2.5 text-xs font-bold text-[#4e6357]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3ece4] bg-white/85 px-3 py-1.5">
                  <QrCode className="h-3.5 w-3.5 text-[#16794c]" />
                  Instant QR pickup
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3ece4] bg-white/85 px-3 py-1.5">
                  <Leaf className="h-3.5 w-3.5 text-[#16794c]" />
                  Local bakeries & cafes
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e3ece4] bg-white/85 px-3 py-1.5">
                  <HeartHandshake className="h-3.5 w-3.5 text-[#ff7b54]" />
                  Community food rescue
                </span>
              </div>
            </div>

            {/* Cute Floating Sticker Showcase */}
            <div className="relative hidden min-h-[260px] items-center justify-center lg:flex">
              <div className="relative h-[250px] w-full max-w-[360px]">
                {/* Top-left sticker */}
                <div className="animate-float absolute top-2 left-0 w-52 rounded-3xl border-2 border-[#e3ece4] bg-white p-3.5 shadow-[0_16px_30px_-14px_rgba(23,43,33,0.18)]">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff3d6] text-2xl">
                      🥐
                    </span>
                    <span className="pill pill-peach rotate-2">-60% OFF</span>
                  </div>
                  <p className="mt-2.5 font-display text-base font-bold text-[#172b21]">
                    Morning Pastry Box
                  </p>
                  <p className="text-xs font-semibold text-[#5e7366]">
                    AED 12.00{" "}
                    <span className="line-through opacity-60">AED 30.00</span>
                  </p>
                </div>

                {/* Bottom-right sticker */}
                <div className="animate-float-alt absolute right-0 bottom-0 w-52 rounded-3xl border-2 border-[#dce8dd] bg-[#16794c] p-4 text-white shadow-[0_18px_32px_-12px_rgba(22,121,76,0.45)]">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-2xl">
                      🥗
                    </span>
                    <span className="rounded-full bg-[#c8f568] px-2.5 py-1 text-[11px] font-extrabold text-[#172b21]">
                      READY NOW
                    </span>
                  </div>
                  <p className="mt-2.5 font-display text-base font-bold">
                    Fresh Harvest Bowl
                  </p>
                  <p className="text-xs font-semibold text-[#d2f5df]">
                    Pickup with 1-tap QR code
                  </p>
                </div>

                {/* Cute Mascot Bubble */}
                <div className="absolute top-14 right-4 flex items-center gap-2 rounded-full border border-[#dce8dd] bg-white py-1.5 pr-3.5 pl-2 shadow-md">
                  <GoodyMascot size={30} />
                  <span className="text-xs font-extrabold text-[#172b21]">
                    Saved & fresh!
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Marketplace products={products} signedIn={!!user} />
      </main>
    </>
  );
}
