"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Td } from "@/components/ui";

const STATUSES = ["ACTIVE", "MISSING_NEXT_GAME", "PERMANENT_INJURY", "RETIRED", "DEAD"];

interface PlayerRowData {
  id: string;
  name: string;
  teamName: string;
  positionName: string;
  sppEarned: number;
  sppExpended: number;
  status: string;
}

export function AdminPlayerRow({ player }: { player: PlayerRowData }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(player);
  const [submitting, setSubmitting] = useState(false);

  async function save() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/players/${player.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppEarned: values.sppEarned,
          sppExpended: values.sppExpended,
          status: values.status,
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
        <Link href={`/players/${player.id}`} className="font-medium hover:text-amber-600">
          {player.name}
        </Link>
      </Td>
      <Td>{player.teamName}</Td>
      <Td>{player.positionName}</Td>
      <Td>
        {editing ? (
          <input
            type="number"
            value={values.sppEarned}
            onChange={(e) => setValues((s) => ({ ...s, sppEarned: Number(e.target.value) }))}
            className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-xs"
          />
        ) : (
          player.sppEarned
        )}
      </Td>
      <Td>
        {editing ? (
          <input
            type="number"
            value={values.sppExpended}
            onChange={(e) => setValues((s) => ({ ...s, sppExpended: Number(e.target.value) }))}
            className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-xs"
          />
        ) : (
          player.sppExpended
        )}
      </Td>
      <Td>
        {editing ? (
          <select
            value={values.status}
            onChange={(e) => setValues((s) => ({ ...s, status: e.target.value }))}
            className="rounded border border-zinc-300 px-1.5 py-0.5 text-xs"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : (
          player.status
        )}
      </Td>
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
