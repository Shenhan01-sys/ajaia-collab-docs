"use client";

import { useEffect, useState } from "react";
import type { User } from "@/lib/types";
import { api, errorMessage } from "./api";
import { ErrorAlert, button } from "./ui";

export function UserPicker() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<User[]>("/api/users")
      .then((list) => !cancelled && setUsers(list))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  async function signIn(userId: string) {
    setSigningIn(userId);
    setError(null);
    try {
      await api("/api/session", { method: "POST", json: { userId } });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/documents");
    } catch (e) {
      setError(errorMessage(e));
      setSigningIn(null);
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold">Simulated sign-in: pick a demo user</h1>
      <p className="mt-1 text-sm text-zinc-600">
        There are no passwords in this demo. To try sharing, use a second browser or a
        private window for another user.
      </p>
      <div className="mt-4 space-y-2">
        <ErrorAlert message={error} />
        {!users && !error && <p className="text-sm text-zinc-500">Loading users…</p>}
        {!users && error && (
          <button
            type="button"
            className={button.secondary}
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        )}
        {users?.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => signIn(u.id)}
            disabled={signingIn !== null}
            className="flex w-full items-center justify-between rounded-md border border-zinc-300 px-4 py-3 text-left hover:border-blue-500 hover:bg-blue-50 disabled:opacity-50"
          >
            <span>
              <span className="block font-medium">{u.name}</span>
              <span className="block text-sm text-zinc-500">{u.email}</span>
            </span>
            <span className="text-sm text-blue-700">
              {signingIn === u.id ? "Signing in…" : "Sign in"}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
