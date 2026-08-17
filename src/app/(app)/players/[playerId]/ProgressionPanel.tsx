"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";

interface SkillOption {
  id: string;
  name: string;
  category: string;
}

const STATS = ["MA", "ST", "AG", "PA", "AV"] as const;
const STAT_LIMIT: Record<string, number> = { MA: 9, ST: 8, AG: 2, PA: 2, AV: 11 };

export function ProgressionPanel({
  playerId,
  sppBalance,
  accessByCategory,
  knownSkillIds,
  allSkills,
  currentStats,
}: {
  playerId: string;
  sppBalance: number;
  accessByCategory: Record<string, string>;
  knownSkillIds: string[];
  allSkills: SkillOption[];
  currentStats: Record<string, number | null>;
}) {
  const router = useRouter();
  const [selectedSkill, setSelectedSkill] = useState(allSkills[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const availableSkills = allSkills.filter(
    (s) => accessByCategory[s.category] !== "NONE" && !knownSkillIds.includes(s.id),
  );

  async function buySkill() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/players/${playerId}/purchase-skill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId: selectedSkill }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Purchase failed");
        return;
      }
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function buyStat(stat: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/players/${playerId}/purchase-stat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stat }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Purchase failed");
        return;
      }
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  function canBuyStat(stat: string): boolean {
    const current = currentStats[stat];
    if (current === null || current === undefined) return false;
    if (stat === "AG" || stat === "PA") return current > STAT_LIMIT[stat]!;
    return current < STAT_LIMIT[stat]!;
  }

  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Spend SPP ({sppBalance} available)</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-semibold text-zinc-500">Purchase Skill — 6 SPP</h3>
          <div className="flex gap-2">
            <select
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value)}
              className="flex-1 rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
            >
              {availableSkills.length === 0 && <option value="">No skills available</option>}
              {availableSkills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
            <button
              onClick={buySkill}
              disabled={submitting || sppBalance < 6 || availableSkills.length === 0}
              className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50"
            >
              Buy
            </button>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold text-zinc-500">Characteristic Increase — 8 SPP</h3>
          <div className="flex flex-wrap gap-2">
            {STATS.map((stat) => (
              <button
                key={stat}
                onClick={() => buyStat(stat)}
                disabled={submitting || sppBalance < 8 || !canBuyStat(stat)}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 disabled:opacity-40"
              >
                +{stat}
              </button>
            ))}
          </div>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </Card>
  );
}
