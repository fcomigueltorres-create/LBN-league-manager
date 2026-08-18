"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface LeagueOption {
  id: string;
  name: string;
  racesAvailable: string[];
}

export function TeamForm({
  leagues,
  defaultLeagueId,
}: {
  leagues: LeagueOption[];
  defaultLeagueId?: string;
}) {
  const router = useRouter();
  const [leagueId, setLeagueId] = useState(defaultLeagueId ?? leagues[0]?.id ?? "");
  const [name, setName] = useState("");
  const [race, setRace] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const races = useMemo(
    () => leagues.find((l) => l.id === leagueId)?.racesAvailable ?? [],
    [leagues, leagueId],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!race) {
      setError("Choose a race");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leagueId, name, race }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Failed to create team");
        return;
      }
      const { team } = (await res.json()) as { team: { id: string } };
      router.push(`/teams/${team.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-lg flex-col gap-4">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">League</span>
        <select
          value={leagueId}
          onChange={(e) => {
            setLeagueId(e.target.value);
            setRace("");
          }}
          className={inputClass}
        >
          {leagues.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Team name</span>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Race</span>
        <select required value={race} onChange={(e) => setRace(e.target.value)} className={inputClass}>
          <option value="" disabled>
            Select a race…
          </option>
          {races.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="self-start rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
      >
        {submitting ? "Creating…" : "Create Team"}
      </button>
    </form>
  );
}

const inputClass =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-amber-500";
