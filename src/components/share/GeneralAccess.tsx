"use client";

import { useState } from "react";
import type { DocumentDetail, GeneralAccess as Access } from "@/lib/types";
import { api, errorMessage } from "../api";
import { ErrorAlert } from "../ui";

const HELP: Record<Access, string> = {
  restricted: "Only the owner and the people listed above can open the link.",
  viewer: "Anyone in Ajaia with the link can view.",
  editor: "Anyone in Ajaia with the link can edit.",
};

const selectClass = "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm";

/** "General access" section of the share dialog. The dialog is owner only. */
export function GeneralAccess({
  documentId,
  access,
  onChange,
}: {
  documentId: string;
  access: Access;
  onChange: (access: Access) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: Access) {
    setBusy(true);
    setError(null);
    try {
      const doc = await api<DocumentDetail>(`/api/documents/${documentId}/access`, {
        method: "PUT",
        json: { access: next },
      });
      onChange(doc.generalAccess);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="general-access-heading" className="mt-4">
      <h3 id="general-access-heading" className="mb-1 text-sm font-semibold">
        General access
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="General access"
          value={access === "restricted" ? "restricted" : "link"}
          disabled={busy}
          // Turning the link on starts with the safer role.
          onChange={(e) => void change(e.target.value === "restricted" ? "restricted" : "viewer")}
          className={selectClass}
        >
          <option value="restricted">Restricted</option>
          <option value="link">Anyone in Ajaia with the link</option>
        </select>
        {access !== "restricted" && (
          <select
            aria-label="Role for anyone with the link"
            value={access}
            disabled={busy}
            onChange={(e) => void change(e.target.value as Access)}
            className={selectClass}
          >
            <option value="viewer">Viewer</option>
            <option value="editor">Editor</option>
          </select>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-500">{HELP[access]}</p>
      <ErrorAlert message={error} />
    </section>
  );
}
