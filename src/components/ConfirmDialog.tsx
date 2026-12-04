"use client";

// App-styled replacement for window.confirm. The safe choice is the primary,
// focused button, so Enter and Esc both keep the user where they are.
import { useCallback, useEffect, useRef, useState } from "react";
import { button, Modal } from "./ui";

export interface ConfirmRequest {
  title: string;
  message: string;
  /** Goes ahead with the action. */
  confirmLabel: string;
  cancelLabel: string;
}

/** Returns a function that asks, and the dialog to render. */
export function useConfirm() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const answer = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmRequest) => {
    answer.current?.(false); // a newer question replaces an open one
    setRequest(next);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const close = (ok: boolean) => {
    answer.current?.(ok);
    answer.current = null;
    setRequest(null);
  };

  const dialog = request && <ConfirmDialog {...request} onClose={close} />;
  return [confirm, dialog] as const;
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onClose,
}: ConfirmRequest & { onClose: (ok: boolean) => void }) {
  const cancel = useRef<HTMLButtonElement>(null);

  // Runs after the dialog inside has opened.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    return () => previous?.focus?.();
  }, []);

  return (
    <Modal title={title} onClose={() => onClose(false)}>
      <p className="text-sm">{message}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={button.secondary} onClick={() => onClose(true)}>
          {confirmLabel}
        </button>
        <button ref={cancel} type="button" className={button.primary} onClick={() => onClose(false)}>
          {cancelLabel}
        </button>
      </div>
    </Modal>
  );
}
