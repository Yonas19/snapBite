"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  ShoppingBag,
  Store,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GoodyMascot } from "@/components/goodagain-logo";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [role, setRole] = useState<"customer" | "merchant">("customer");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const s = createClient();
    const result =
      mode === "in"
        ? await s.auth.signInWithPassword({ email, password })
        : await s.auth.signUp({
            email,
            password,
            options: { data: { full_name: name, role } },
          });

    if (result.error) {
      setError(result.error.message);
      setBusy(false);
      return;
    }

    if (mode === "up" && !result.data.session) {
      setError(
        role === "merchant"
          ? "Check your email to confirm your account. If this email already has an account, switch to Sign in, choose Shop / Cafe, and sign in with that account."
          : "Check your email to confirm your account, then sign in."
      );
      setBusy(false);
      return;
    }

    const userId = result.data.user?.id;
    if (!userId) {
      setError("Could not load your account. Please try signing in again.");
      setBusy(false);
      return;
    }

    let destination = role === "merchant" ? "/dashboard" : "/";
    if (mode === "in") {
      const { data: profile, error: profileError } = await s
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) {
        setError("Could not load your account role. Please try again.");
        setBusy(false);
        return;
      }

      if (role === "merchant") {
        const { data: updatedUser, error: roleUpdateError } =
          await s.auth.updateUser({ data: { role: "merchant" } });

        if (roleUpdateError || !updatedUser.user) {
          setError(
            roleUpdateError?.message ??
              "Could not activate merchant access. Please try signing in again."
          );
          setBusy(false);
          return;
        }
        destination = "/dashboard";
      } else {
        if (profile?.role === "merchant") {
          destination = "/dashboard";
        } else {
          const { data: updatedUser, error: roleUpdateError } =
            await s.auth.updateUser({ data: { role: "customer" } });

          if (roleUpdateError || !updatedUser.user) {
            setError(
              roleUpdateError?.message ??
                "Could not activate customer access. Please try signing in again."
            );
            setBusy(false);
            return;
          }
          destination = "/";
        }
      }
    }

    router.push(destination);
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-[500px] flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#dce8dd] bg-white px-3.5 py-2 text-xs font-bold text-[#4e6357] shadow-xs transition-colors hover:bg-[#f3faf4] hover:text-[#172b21]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to marketplace</span>
        </Link>
        <Link href="/" className="flex items-center gap-2">
          <GoodyMascot size={32} />
          <span className="font-display text-lg font-bold text-[#16794c]">
            SnapBite
          </span>
        </Link>
      </div>

      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-14 h-36 w-36 rounded-full bg-[#c8f568]/35 blur-xl"
        />

        <div className="relative">
          <div className="mb-5 flex items-center gap-3">
            <GoodyMascot size={52} className="animate-float shrink-0" />
            <div>
              <span className="pill pill-lime mb-1">
                <Sparkles className="h-3 w-3" />
                {mode === "in" ? "WELCOME BACK" : "JOIN GOODAGAIN"}
              </span>
              <h1 className="font-display text-2xl font-bold text-[#172b21] sm:text-3xl">
                {mode === "in" ? "Good to see you!" : "Create your account"}
              </h1>
            </div>
          </div>

          {/* Segmented Mode Switch */}
          <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-full border border-[#e3ece4] bg-[#f4f9f4] p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("in");
                setError("");
              }}
              className={`cursor-pointer rounded-full py-2 text-sm font-bold transition-all ${
                mode === "in"
                  ? "bg-white text-[#16794c] shadow-xs"
                  : "text-[#5e7366] hover:text-[#172b21]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("up");
                setError("");
              }}
              className={`cursor-pointer rounded-full py-2 text-sm font-bold transition-all ${
                mode === "up"
                  ? "bg-white text-[#16794c] shadow-xs"
                  : "text-[#5e7366] hover:text-[#172b21]"
              }`}
            >
              Create account
            </button>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            {mode === "up" && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                  Full name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5e7366]" />
                  <input
                    className="input pl-10"
                    required
                    placeholder="e.g. Maya Lin"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                {mode === "up" ? "I want to join as" : "I am signing in as"}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={role === "customer"}
                  onClick={() => setRole("customer")}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition-all ${
                    role === "customer"
                      ? "border-[#16794c] bg-[#e9f9ef]"
                      : "border-[#e3ece4] bg-white hover:border-[#c3dcc7]"
                  }`}
                >
                  <ShoppingBag className="h-5 w-5 text-[#16794c]" />
                  <span className="text-sm font-extrabold text-[#172b21]">
                    Food Lover
                  </span>
                  <span className="text-[11px] font-medium text-[#5e7366]">
                    Rescue surplus bags
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={role === "merchant"}
                  onClick={() => setRole("merchant")}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition-all ${
                    role === "merchant"
                      ? "border-[#16794c] bg-[#e9f9ef]"
                      : "border-[#e3ece4] bg-white hover:border-[#c3dcc7]"
                  }`}
                >
                  <Store className="h-5 w-5 text-[#ff7b54]" />
                  <span className="text-sm font-extrabold text-[#172b21]">
                    Shop / Cafe
                  </span>
                  <span className="text-[11px] font-medium text-[#5e7366]">
                    List & sell surplus
                  </span>
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5e7366]" />
                <input
                  className="input pl-10"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5e7366]" />
                <input
                  className="input pr-11 pl-10"
                  type={showPass ? "text" : "password"}
                  minLength={6}
                  required
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPass ? "Hide password" : "Show password"}
                  onClick={() => setShowPass(!showPass)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#5e7366] hover:bg-[#edf5ee]"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[#f5c2b8] bg-[#fff0ec] px-3.5 py-2.5 text-sm font-semibold text-[#a13d32]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn w-full py-3.5 text-base"
            >
              {busy
                ? "Just a sec..."
                : mode === "in"
                  ? "Sign in to SnapBite"
                  : "Create my account"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
