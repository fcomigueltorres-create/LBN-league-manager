"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";

export function NavBar({ name, role }: { name: string; role: Role }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="text-lg font-bold text-zinc-900">
            LBN League Manager
          </Link>
          <nav className="flex gap-4 text-sm font-medium text-zinc-600">
            <Link href="/dashboard" className="hover:text-amber-600">
              Dashboard
            </Link>
            {role === "ADMIN" && (
              <Link href="/admin" className="hover:text-amber-600">
                Admin
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm text-zinc-600">
          <span>
            {name} <span className="text-zinc-400">·</span>{" "}
            <span className="uppercase text-zinc-400">{role.replace("_", " ")}</span>
          </span>
          <button
            onClick={handleLogout}
            className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
