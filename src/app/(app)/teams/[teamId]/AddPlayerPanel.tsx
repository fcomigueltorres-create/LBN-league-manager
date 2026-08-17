"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";

interface PositionOption {
  id: string;
  name: string;
  type: string;
  cost: number;
  maxQty: number | null;
}

export function AddPlayerPanel({
  teamId,
  positions,
  rosterFull,
}: {
  teamId: string;
  positions: PositionOption[];
  rosterFull: boolean;
}) {
  const router = useRouter();
  const [positionId, setPositionId] = useState(positions[0]?.id ?? "");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/teams/${teamId}/players`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ positionId, name }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Failed to hire player");
        return;
      }
      setName("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Hire Player</h2>
      {rosterFull ? (
        <p className="text-sm text-zinc-500">Roster is full (16 players).</p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <select
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
          >
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.type}) — {p.cost.toLocaleString()} gp
                {p.maxQty !== null ? ` [max ${p.maxQty}]` : ""}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Player name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="self-start rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-60"
          >
            {submitting ? "Hiring…" : "Hire"}
          </button>
        </form>
      )}
    </Card>
  );
}
