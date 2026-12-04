"use client";

import { useEffect, useState } from "react";
import type {
  GeneralAccess as GeneralAccessValue,
  ShareEntry,
  ShareRole,
  User,
} from "@/lib/types";
import { api, errorMessage } from "./api";
import { GeneralAccess } from "./share/GeneralAccess";
import { ErrorAlert, Modal, button } from "./ui";

export function ShareDialog({
  documentId,
  title,
  owner,
  shares,
  onChange,
  generalAccess,
  onAccessChange,
  onClose,
}: {
  documentId: string;
  title: string;
  owner: User;
  shares: ShareEntry[];
  onChange: (shares: ShareEntry[]) => void;
  generalAccess: GeneralAccessValue;
  onAccessChange: (access: GeneralAccessValue) => void;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const base = `/api/documents/${documentId}/shares`;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  async function copyLink() {
    const url = `${window.location.origin}/documents/${documentId}`;
    setError(null);
    try {
      await navigator.clipboard.writeText(url);
      setToast("Link copied");
    } catch {
      setError(`Couldn't copy the link. Copy it by hand: ${url}`);
    }
  }

  async function run(request: () => Promise<ShareEntry[]>, done: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      onChange(await request());
      setNotice(done);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const grant = (address: string, nextRole: ShareRole) => () =>
    api<ShareEntry[]>(base, { method: "POST", json: { email: address, role: nextRole } });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!address) {
      setError("Enter an email address.");
      return;
    }
    if (await run(grant(address, role), `Shared with ${address} as ${role}.`)) {
      setEmail("");
    }
  }

  return (
    <Modal title={`Share "${title}"`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-wrap gap-2">
        <input
          type="email"
          aria-label="Email address"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          className="min-w-0 flex-1 rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
        />
        <select
          aria-label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value as ShareRole)}
          className="rounded-md border border-zinc-300 bg-white px-2 text-sm"
        >
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <button type="submit" className={button.primary} disabled={busy}>
          Share
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-500">
        Demo accounts: alice@ajaia.test, bob@ajaia.test, carol@ajaia.test
      </p>

      <div className="mt-3 space-y-2">
        <ErrorAlert message={error} />
        {notice && (
          <p role="status" className="text-sm text-emerald-700">
            {notice}
          </p>
        )}
      </div>

      <h3 className="mt-4 mb-1 text-sm font-semibold">People with access</h3>
      <ul className="divide-y divide-zinc-200">
        <li className="flex items-center justify-between gap-2 py-2">
          <Person user={owner} />
          <span className="text-sm text-zinc-500">Owner</span>
        </li>
        {shares.map(({ user, role: current }) => (
          <li key={user.id} className="flex items-center justify-between gap-2 py-2">
            <Person user={user} />
            <span className="flex items-center gap-2">
              <select
                aria-label={`Role for ${user.name}`}
                value={current}
                disabled={busy}
                onChange={(e) => {
                  const next = e.target.value as ShareRole;
                  void run(grant(user.email, next), `${user.name} is now ${next}.`);
                }}
                className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                type="button"
                aria-label={`Remove access for ${user.name}`}
                disabled={busy}
                onClick={() =>
                  void run(
                    () => api<ShareEntry[]>(`${base}/${user.id}`, { method: "DELETE" }),
                    `Removed ${user.name}.`,
                  )
                }
                className="rounded px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
      {shares.length === 0 && (
        <p className="text-sm text-zinc-500">Not shared with anyone yet.</p>
      )}

      <GeneralAccess documentId={documentId} access={generalAccess} onChange={onAccessChange} />

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-4">
        <button type="button" className={button.secondary} onClick={() => void copyLink()}>
          Copy link
        </button>
        <p className="text-xs text-zinc-500">
          {generalAccess === "restricted"
            ? "Only people with access can open this link"
            : "Anyone signed in to Ajaia can open this link"}
        </p>
      </div>
      {/* Inside the dialog so it shows above the backdrop. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center"
      >
        {toast && (
          <span className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </span>
        )}
      </div>
    </Modal>
  );
}

function Person({ user }: { user: User }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium">{user.name}</span>
      <span className="block truncate text-xs text-zinc-500">{user.email}</span>
    </span>
  );
}
