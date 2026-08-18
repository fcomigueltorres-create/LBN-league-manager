"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface TeamRoster {
  id: string;
  name: string;
  players: { id: string; name: string; position: string }[];
}

interface InducementOption {
  id: string;
  name: string;
  costPerUnit: number;
  maxQty: number;
}

type ActionKind = "TOUCHDOWN" | "INTERCEPTION" | "CASUALTY" | "BHE";
const ACTIONS: { key: ActionKind; label: string }[] = [
  { key: "TOUCHDOWN", label: "TD" },
  { key: "INTERCEPTION", label: "INT" },
  { key: "CASUALTY", label: "Cas" },
  { key: "BHE", label: "BHE" },
];

interface InjuryRow {
  id: string;
  playerId: string;
  teamId: string;
  d16Roll: number;
  lastingInjuryD6?: number;
}

export function MatchReportForm({
  matchId,
  homeTeam,
  awayTeam,
  inducements,
}: {
  matchId: string;
  homeTeam: TeamRoster;
  awayTeam: TeamRoster;
  inducements: InducementOption[];
}) {
  const router = useRouter();
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [actionCounts, setActionCounts] = useState<Record<string, number>>({});
  const [injuries, setInjuries] = useState<InjuryRow[]>([]);
  const [inducementQty, setInducementQty] = useState<Record<string, number>>({});
  const [starTeamId, setStarTeamId] = useState("");
  const [starPlayerId, setStarPlayerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const allPlayers = [
    ...homeTeam.players.map((p) => ({ ...p, teamId: homeTeam.id })),
    ...awayTeam.players.map((p) => ({ ...p, teamId: awayTeam.id })),
  ];

  function actionKey(playerId: string, action: ActionKind) {
    return `${playerId}:${action}`;
  }

  function setCount(playerId: string, action: ActionKind, value: number) {
    setActionCounts((prev) => ({ ...prev, [actionKey(playerId, action)]: value }));
  }

  function addInjuryRow() {
    setInjuries((prev) => [
      ...prev,
      { id: crypto.randomUUID(), playerId: allPlayers[0]?.id ?? "", teamId: allPlayers[0]?.teamId ?? "", d16Roll: 1 },
    ]);
  }

  function updateInjuryRow(id: string, patch: Partial<InjuryRow>) {
    setInjuries((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeInjuryRow(id: string) {
    setInjuries((prev) => prev.filter((row) => row.id !== id));
  }

  function inducementKey(teamId: string, inducementId: string) {
    return `${teamId}:${inducementId}`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const playerActions = Object.entries(actionCounts)
        .filter(([, count]) => count > 0)
        .map(([key, count]) => {
          const [playerId, action] = key.split(":") as [string, ActionKind];
          const player = allPlayers.find((p) => p.id === playerId)!;
          return { playerId, teamId: player.teamId, action, count };
        });

      const inducementSelections = Object.entries(inducementQty)
        .filter(([, qty]) => qty > 0)
        .map(([key, qty]) => {
          const [teamId, inducementId] = key.split(":") as [string, string];
          return { teamId, inducementId, qty };
        });

      const res = await fetch(`/api/matches/${matchId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeScore,
          awayScore,
          playerActions,
          injuries: injuries.map((i) => ({
            playerId: i.playerId,
            teamId: i.teamId,
            d16Roll: i.d16Roll,
            lastingInjuryD6: i.lastingInjuryD6,
          })),
          inducements: inducementSelections,
          starPlayerNominee: starTeamId && starPlayerId ? { teamId: starTeamId, playerId: starPlayerId } : undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Failed to submit report");
        return;
      }
      router.push(`/matches/${matchId}/report`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-6">
        <ScoreField label={homeTeam.name} value={homeScore} onChange={setHomeScore} />
        <ScoreField label={awayTeam.name} value={awayScore} onChange={setAwayScore} />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Player Actions</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {[homeTeam, awayTeam].map((team) => (
            <div key={team.id}>
              <h3 className="mb-2 text-sm font-medium text-zinc-700">{team.name}</h3>
              <div className="overflow-x-auto rounded-md border border-zinc-200">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Player</th>
                      {ACTIONS.map((a) => (
                        <th key={a.key} className="w-14 px-1 py-1.5 text-center">
                          {a.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {team.players.map((p) => (
                      <tr key={p.id} className="border-t border-zinc-100">
                        <td className="px-2 py-1 text-zinc-700">{p.name}</td>
                        {ACTIONS.map((a) => (
                          <td key={a.key} className="px-1 py-1 text-center">
                            <input
                              type="number"
                              min={0}
                              defaultValue={0}
                              onChange={(e) => setCount(p.id, a.key, Number(e.target.value))}
                              className="w-12 rounded border border-zinc-300 px-1 py-0.5 text-center"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase text-zinc-500">Injuries / Casualties</h2>
          <button type="button" onClick={addInjuryRow} className="text-xs font-medium text-amber-600 hover:underline">
            + Add injury
          </button>
        </div>
        {injuries.length === 0 ? (
          <p className="text-sm text-zinc-400">No casualties this match.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {injuries.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-200 p-2 text-sm">
                <select
                  value={row.playerId}
                  onChange={(e) => {
                    const player = allPlayers.find((p) => p.id === e.target.value)!;
                    updateInjuryRow(row.id, { playerId: player.id, teamId: player.teamId });
                  }}
                  className="rounded border border-zinc-300 px-2 py-1"
                >
                  {allPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.position})
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1">
                  D16
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={row.d16Roll}
                    onChange={(e) => updateInjuryRow(row.id, { d16Roll: Number(e.target.value) })}
                    className="w-16 rounded border border-zinc-300 px-2 py-1"
                  />
                </label>
                {row.d16Roll >= 13 && row.d16Roll <= 14 && (
                  <label className="flex items-center gap-1">
                    Stat D6
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={row.lastingInjuryD6 ?? 1}
                      onChange={(e) => updateInjuryRow(row.id, { lastingInjuryD6: Number(e.target.value) })}
                      className="w-16 rounded border border-zinc-300 px-2 py-1"
                    />
                  </label>
                )}
                <button type="button" onClick={() => removeInjuryRow(row.id)} className="ml-auto text-xs text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Inducements Used</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {[homeTeam, awayTeam].map((team) => (
            <div key={team.id}>
              <h3 className="mb-2 text-sm font-medium text-zinc-700">{team.name}</h3>
              <div className="flex flex-col gap-1">
                {inducements.map((ind) => (
                  <div key={ind.id} className="flex items-center justify-between text-xs">
                    <span>
                      {ind.name} <span className="text-zinc-400">({ind.costPerUnit.toLocaleString()} gp)</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={ind.maxQty}
                      defaultValue={0}
                      onChange={(e) =>
                        setInducementQty((prev) => ({ ...prev, [inducementKey(team.id, ind.id)]: Number(e.target.value) }))
                      }
                      className="w-14 rounded border border-zinc-300 px-1 py-0.5 text-center"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Star Player Nominee (optional)</h2>
        <div className="flex gap-2">
          <select
            value={starTeamId}
            onChange={(e) => {
              setStarTeamId(e.target.value);
              setStarPlayerId("");
            }}
            className="rounded border border-zinc-300 px-2 py-1.5 text-sm"
          >
            <option value="">No nominee</option>
            <option value={homeTeam.id}>{homeTeam.name}</option>
            <option value={awayTeam.id}>{awayTeam.name}</option>
          </select>
          {starTeamId && (
            <select
              value={starPlayerId}
              onChange={(e) => setStarPlayerId(e.target.value)}
              className="rounded border border-zinc-300 px-2 py-1.5 text-sm"
            >
              <option value="">Select player…</option>
              {(starTeamId === homeTeam.id ? homeTeam.players : awayTeam.players).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="self-start rounded-md bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
      >
        {submitting ? "Submitting…" : "Submit Report"}
      </button>
    </form>
  );
}

function ScoreField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label} score</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-md border border-zinc-300 px-3 py-2 text-lg font-semibold"
      />
    </label>
  );
}
