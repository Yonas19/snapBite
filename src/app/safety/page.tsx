"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  Send,
  Loader2,
} from "lucide-react";
import { GoodyMascot } from "@/components/goodagain-logo";

const QUICK_PROMPTS = [
  "How should I store this safely?",
  "Best before vs Use by date?",
  "What signs of spoilage should I check?",
];

function SafetyAssistantInner() {
  const q = useSearchParams();
  const product = q.get("product") ?? "";
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(customPrompt?: string) {
    const promptToSend = (customPrompt ?? question).trim() || "Is this safe to eat?";
    if (customPrompt) setQuestion(customPrompt);
    setLoading(true);
    try {
      const r = await fetch("/api/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product, question: promptToSend }),
      });
      const d = await r.json();
      setAnswer(d.answer ?? d.error ?? "Unable to get guidance.");
    } catch {
      setAnswer("Unable to reach the food safety assistant right now.");
    }
    setLoading(false);
  }

  return (
    <main className="shell max-w-[700px]">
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

      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#c8f568]/30 blur-2xl"
        />

        <div className="relative">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="pill pill-lime">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI FOOD GUIDANCE
            </span>
            {product && (
              <span className="pill pill-peach">Item: {product}</span>
            )}
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-[#172b21] sm:text-4xl">
            Food safety assistant
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5e7366]">
            AI cannot verify food safety from a product name or photo alone.
            Always check storage temperature, expiry dates, packaging seal, and
            signs of spoilage. When in doubt, throw it out.
          </p>

          {/* Quick Prompt Chips */}
          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => ask(chip)}
                className="cursor-pointer rounded-full border border-[#dce8dd] bg-[#f4fbf5] px-3.5 py-1.5 text-xs font-bold text-[#16794c] transition-colors hover:border-[#16794c] hover:bg-[#e2f8ea]"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5e7366]">
              Your question
            </label>
            <textarea
              className="input resize-y"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about fridge storage, reheating, allergens or best-before dates..."
            />
            <button
              type="button"
              className="btn mt-3"
              onClick={() => ask()}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Thinking...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Ask AI buddy</span>
                </>
              )}
            </button>
          </div>

          {answer && (
            <div className="mt-6 rounded-3xl border border-[#c8e6cd] bg-[#f2fbf4] p-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#16794c]">
                <Sparkles className="h-4 w-4" />
                <span>General Food-Safety Guidance</span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#172b21]">
                {answer}
              </p>
            </div>
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#ffe2c7] bg-[#fff7ef] px-4 py-3 text-xs font-medium text-[#7b491c]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff7b54]" />
            <span>
              Never use AI advice to override a recall notice, food label, or
              guidance from a local food-safety authority.
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function Safety() {
  return (
    <Suspense
      fallback={
        <main className="shell max-w-[700px]">
          <div className="card p-8 text-center text-sm font-bold text-[#5e7366]">
            Loading food safety assistant...
          </div>
        </main>
      }
    >
      <SafetyAssistantInner />
    </Suspense>
  );
}
