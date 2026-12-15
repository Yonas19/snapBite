import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, ShoppingBag, Coins, Sparkles, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MerchantDashboard } from "@/components/merchant-dashboard";
import { SiteNav } from "@/components/site-nav";
import { SignOut } from "@/components/sign-out";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function Dashboard() {
  const s = await createClient();
  const {
    data: { user },
  } = await s.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();
  const { data: savedProfile, error: profileError } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Merchant profile lookup failed", {
      code: profileError.code,
      message: profileError.message,
    });
    return (
      <main className="shell">
        <p role="alert" className="card p-6 text-sm font-semibold text-[#a13d32]">
          We couldn&apos;t verify your merchant account. Check the Supabase
          profile permissions and role-sync SQL in the README, then try again.
        </p>
      </main>
    );
  }

  const metadataRole = user.user_metadata?.role;
  let profile = savedProfile;
  if (!profile) {
    const requestedRole = metadataRole === "merchant" ? "merchant" : "customer";
    const { data: createdProfile, error: createError } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email ?? null,
        full_name:
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : "",
        role: requestedRole,
      })
      .select("*")
      .single();

    if (createError) {
      console.error("Merchant profile creation failed", {
        code: createError.code,
        message: createError.message,
      });
      return (
        <main className="shell">
          <p role="alert" className="card p-6 text-sm font-semibold text-[#a13d32]">
            We couldn&apos;t set up your account profile. Check the Supabase
            profile grants in the README, then try again.
          </p>
        </main>
      );
    }
    profile = createdProfile;
  } else if (metadataRole === "merchant" && profile.role === "customer") {
    const { data: updatedProfile, error: updateError } = await admin
      .from("profiles")
      .update({ role: "merchant" })
      .eq("id", user.id)
      .select("*")
      .single();

    if (updateError) {
      console.error("Merchant role sync failed", {
        code: updateError.code,
        message: updateError.message,
      });
      return (
        <main className="shell">
          <p role="alert" className="card p-6 text-sm font-semibold text-[#a13d32]">
            We couldn&apos;t activate your merchant profile. Apply the profile
            role-sync grants in the README, then try again.
          </p>
        </main>
      );
    }
    profile = updatedProfile;
  }

  if (profile?.role !== "merchant") redirect("/");

  const { data: products } = await s
    .from("products")
    .select("*")
    .eq("merchant_id", user.id)
    .order("created_at", { ascending: false });

  const { data: orders } = await s
    .from("orders")
    .select("*,order_items(*,products(name))")
    .eq("merchant_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const total = (orders ?? [])
    .filter((o) => o.status === "completed")
    .reduce((n, o) => n + Number(o.total), 0);

  return (
    <>
      <SiteNav user={{ email: user.email ?? "", role: "merchant" }} />

      <main className="shell">
        {/* Cute Merchant Header */}
        <section className="mb-6 flex flex-col justify-between gap-4 rounded-[30px] border border-[#dce8dd] bg-gradient-to-r from-white via-[#f3faf4] to-[#fff6ee] p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="pill pill-lime">
                <Store className="h-3.5 w-3.5" />
                MERCHANT STUDIO
              </span>
              <span className="pill">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#16794c]" />
                Live order sync
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#172b21] sm:text-4xl">
              {profile.business_name ?? "Your Shop Dashboard"}
            </h1>
            <p className="mt-1 text-sm font-medium text-[#5e7366]">
              Publish surplus drops, track incoming QR pickups, and share
              donations.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/subscribe" className="btn secondary shrink-0">
              <Sparkles className="h-4 w-4 text-[#ff7b54]" />
              <span>Merchant plan</span>
            </Link>
            <SignOut />
          </div>
        </section>

        {/* Cute Pastel KPI Cards */}
        <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="card flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e2f8ea] text-[#16794c]">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5e7366]">
                Products listed
              </p>
              <div className="stat mt-0.5">{products?.length ?? 0}</div>
            </div>
          </div>

          <div className="card flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ffeae2] text-[#d9532f]">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5e7366]">
                Orders received
              </p>
              <div className="stat mt-0.5">{orders?.length ?? 0}</div>
            </div>
          </div>

          <div className="card flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fff3cc] text-[#9c6d00]">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5e7366]">
                Completed sales
              </p>
              <div className="stat mt-0.5">AED {total.toFixed(2)}</div>
            </div>
          </div>
        </section>

        <MerchantDashboard
          products={products ?? []}
          orders={orders ?? []}
          userId={user.id}
        />
      </main>
    </>
  );
}
