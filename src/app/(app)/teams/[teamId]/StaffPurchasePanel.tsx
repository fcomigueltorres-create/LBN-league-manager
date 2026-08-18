"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";

export function StaffPurchasePanel({
  teamId,
  rerolls,
  hasApothecary,
}: {
  teamId: string;
  rerolls: number;
  hasApothecary: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);

  async function purchase(item: "REROLL" | "APOTHECARY" | "ASSISTANT_COACH", qty = 1) {
    setError(null);
    setSubmitting(item);
    try {
      const res = await fetch(`/api/teams/${teamId}/purchase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, qty }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Purchase failed");
        return;
      }
      router.refresh();
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Staff & Rerolls</h2>
      <div className="flex flex-col gap-2">
        <button
          onClick={() => purchase("REROLL")}
          disabled={submitting !== null || rerolls >= 8}
          className="rounded-md border border-zinc-300 px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          Buy Reroll ({rerolls}/8)
        </button>
        <button
          onClick={() => purchase("ASSISTANT_COACH")}
          disabled={submitting !== null}
          className="rounded-md border border-zinc-300 px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          Buy Assistant Coach
        </button>
        <button
          onClick={() => purchase("APOTHECARY")}
          disabled={submitting !== null || hasApothecary}
          className="rounded-md border border-zinc-300 px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          {hasApothecary ? "Apothecary Owned" : "Buy Apothecary"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  );
}
