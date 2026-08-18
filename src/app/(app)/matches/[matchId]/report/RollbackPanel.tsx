"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RollbackPanel({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleRollback() {
    if (!reason.trim()) {
      setError("A reason is required to roll back a report");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/report`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ROLLBACK", reason }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Rollback failed");
        return;
      }
      router.push(`/matches/${matchId}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-3 rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
      >
        Roll back report
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
      <p className="mb-2 text-xs text-red-800">
        Rolling back permanently undoes this report&apos;s SPP, treasury, injury, and standings effects, and
        reopens the match for a new submission. This cannot be undone automatically.
      </p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason for rollback (required, logged to audit trail)"
        rows={2}
        className="mb-2 w-full rounded border border-zinc-300 px-2 py-1 text-sm"
      />
      {error && <p className="mb-2 text-xs text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={handleRollback}
          disabled={submitting}
          className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
        >
          {submitting ? "Rolling back…" : "Confirm rollback"}
        </button>
        <button onClick={() => setOpen(false)} className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs">
          Cancel
        </button>
      </div>
    </div>
  );
}
