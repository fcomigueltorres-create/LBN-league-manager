"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Td } from "@/components/ui";

interface TeamRowData {
  id: string;
  name: string;
  leagueName: string;
  managerName: string;
  playerCount: number;
  treasuryBalance: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
}

export function AdminTeamRow({ team }: { team: TeamRowData }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(team);
  const [submitting, setSubmitting] = useState(false);

  async function save() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          treasuryBalance: values.treasuryBalance,
          wins: values.wins,
          draws: values.draws,
          losses: values.losses,
          points: values.points,
        }),
      });
      if (res.ok) {
        setEditing(false);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <tr>
      <Td>
        <Link href={`/teams/${team.id}`} className="font-medium hover:text-amber-600">
          {team.name}
        </Link>
      </Td>
      <Td>{team.leagueName}</Td>
      <Td>{team.managerName}</Td>
      <Td>{team.playerCount}</Td>
      <Td>
        {editing ? (
          <NumberInput value={values.treasuryBalance} onChange={(v) => setValues((s) => ({ ...s, treasuryBalance: v }))} />
        ) : (
          `${team.treasuryBalance.toLocaleString()} gp`
        )}
      </Td>
      <Td>{editing ? <NumberInput value={values.wins} onChange={(v) => setValues((s) => ({ ...s, wins: v }))} /> : team.wins}</Td>
      <Td>{editing ? <NumberInput value={values.draws} onChange={(v) => setValues((s) => ({ ...s, draws: v }))} /> : team.draws}</Td>
      <Td>{editing ? <NumberInput value={values.losses} onChange={(v) => setValues((s) => ({ ...s, losses: v }))} /> : team.losses}</Td>
      <Td>{editing ? <NumberInput value={values.points} onChange={(v) => setValues((s) => ({ ...s, points: v }))} /> : team.points}</Td>
      <Td>
        {editing ? (
          <div className="flex gap-1">
            <button onClick={save} disabled={submitting} className="text-xs font-medium text-amber-600 hover:underline">
              Save
            </button>
            <button onClick={() => setEditing(false)} className="text-xs text-zinc-500 hover:underline">
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setEditing(true)} className="text-xs font-medium text-zinc-600 hover:underline">
            Edit
          </button>
        )}
      </Td>
    </tr>
  );
}

function NumberInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-20 rounded border border-zinc-300 px-1.5 py-0.5 text-xs"
    />
  );
}
