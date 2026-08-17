"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TIEBREAKER_OPTIONS = [
  { value: "most_wins", label: "Most wins" },
  { value: "head_to_head", label: "Head to head" },
  { value: "td_diff", label: "Touchdown difference" },
] as const;

const LEAGUE_SYSTEMS = ["ROUND_ROBIN", "KNOCKOUT", "SWISS", "FREE_MATCH"] as const;

export function LeagueForm({ rosterTeamNames }: { rosterTeamNames: string[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [season, setSeason] = useState("");
  const [teamBudget, setTeamBudget] = useState(1_000_000);
  const [scoringWin, setScoringWin] = useState(3);
  const [scoringDraw, setScoringDraw] = useState(1);
  const [scoringLoss, setScoringLoss] = useState(0);
  const [leagueSystem, setLeagueSystem] = useState<(typeof LEAGUE_SYSTEMS)[number]>("ROUND_ROBIN");
  const [mvpRules, setMvpRules] = useState("One MVP per team per match, awarded by the submitting coach.");
  const [playoffPositions, setPlayoffPositions] = useState<number | "">("");
  const [racesAvailable, setRacesAvailable] = useState<string[]>([]);
  const [tiebreakers, setTiebreakers] = useState<string[]>(["most_wins", "head_to_head", "td_diff"]);
  const [specialRulesText, setSpecialRulesText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleRace(race: string) {
    setRacesAvailable((prev) => (prev.includes(race) ? prev.filter((r) => r !== race) : [...prev, race]));
  }

  function toggleTiebreaker(value: string) {
    setTiebreakers((prev) => (prev.includes(value) ? prev.filter((t) => t !== value) : [...prev, value]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/leagues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          season,
          teamBudget,
          scoringWin,
          scoringDraw,
          scoringLoss,
          leagueSystem,
          mvpRules,
          playoffPositions: playoffPositions === "" ? null : playoffPositions,
          racesAvailable,
          tiebreakers,
          specialRules: specialRulesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Failed to create league");
        return;
      }
      const { league } = (await res.json()) as { league: { id: string } };
      router.push(`/leagues/${league.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="League name">
          <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Season">
          <input required value={season} onChange={(e) => setSeason(e.target.value)} className={inputClass} />
        </Field>
      </div>

      <Field label="Races available">
        <div className="flex flex-wrap gap-2">
          {rosterTeamNames.map((race) => (
            <label
              key={race}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                racesAvailable.includes(race)
                  ? "border-amber-500 bg-amber-50 text-amber-700"
                  : "border-zinc-300 text-zinc-600"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={racesAvailable.includes(race)}
                onChange={() => toggleRace(race)}
              />
              {race}
            </label>
          ))}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Team budget (gold)">
          <input
            type="number"
            required
            min={0}
            value={teamBudget}
            onChange={(e) => setTeamBudget(Number(e.target.value))}
            className={inputClass}
          />
        </Field>
        <Field label="Win pts">
          <input type="number" min={0} value={scoringWin} onChange={(e) => setScoringWin(Number(e.target.value))} className={inputClass} />
        </Field>
        <Field label="Draw pts">
          <input type="number" min={0} value={scoringDraw} onChange={(e) => setScoringDraw(Number(e.target.value))} className={inputClass} />
        </Field>
        <Field label="Loss pts">
          <input type="number" min={0} value={scoringLoss} onChange={(e) => setScoringLoss(Number(e.target.value))} className={inputClass} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="League system">
          <select
            value={leagueSystem}
            onChange={(e) => setLeagueSystem(e.target.value as typeof leagueSystem)}
            className={inputClass}
          >
            {LEAGUE_SYSTEMS.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ")}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Playoff positions (optional)">
          <input
            type="number"
            min={0}
            value={playoffPositions}
            onChange={(e) => setPlayoffPositions(e.target.value === "" ? "" : Number(e.target.value))}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Tiebreakers (in order)">
        <div className="flex flex-wrap gap-2">
          {TIEBREAKER_OPTIONS.map((tb) => (
            <label
              key={tb.value}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                tiebreakers.includes(tb.value)
                  ? "border-amber-500 bg-amber-50 text-amber-700"
                  : "border-zinc-300 text-zinc-600"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={tiebreakers.includes(tb.value)}
                onChange={() => toggleTiebreaker(tb.value)}
              />
              {tb.label}
            </label>
          ))}
        </div>
      </Field>

      <Field label="MVP rules">
        <textarea value={mvpRules} onChange={(e) => setMvpRules(e.target.value)} className={inputClass} rows={2} />
      </Field>

      <Field label="Special rules (comma-separated)">
        <input
          value={specialRulesText}
          onChange={(e) => setSpecialRulesText(e.target.value)}
          placeholder="Brutos brutales, Sobornos y corrupción"
          className={inputClass}
        />
      </Field>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="self-start rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
      >
        {submitting ? "Creating…" : "Create League"}
      </button>
    </form>
  );
}

const inputClass =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-amber-500";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
    </label>
  );
}
