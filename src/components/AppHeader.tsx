"use client";

import Link from "next/link";
import { useState } from "react";
import type { User } from "@/lib/types";
import { api, errorMessage } from "./api";
import { discardAllSavers, flushAllSavers } from "./autosave";
import { Logo } from "./Logo";
import { button } from "./ui";

export function AppHeader({ user }: { user: User | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function switchUser() {
    setBusy(true);
    setError(null);
    try {
      // A refused save (e.g. access was removed) must not trap the user here.
      if (!(await flushAllSavers())) {
        if (!window.confirm("Your latest changes are not saved. Switch user anyway?")) {
          setBusy(false);
          return;
        }
        discardAllSavers();
      }
      await api("/api/session", { method: "DELETE" });
      // Full navigation so no data from the previous user stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <header className="print-hide border-b border-zinc-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5">
        <Link href={user ? "/documents" : "/"} className="flex items-center gap-2 font-semibold">
          <Logo />
          Ajaia Docs
        </Link>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span>
              Signed in as <strong>{user.name}</strong>
              <span className="hidden text-zinc-500 sm:inline"> ({user.email})</span>
            </span>
            <button
              type="button"
              onClick={switchUser}
              disabled={busy}
              className={button.secondary}
            >
              Switch user
            </button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mx-auto max-w-5xl px-4 pb-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </header>
  );
}
