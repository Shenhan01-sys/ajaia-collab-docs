// Cards for the open suggestions, shown above the comments.
import { useEditorState, type Editor } from "@tiptap/react";
import { button } from "../ui";
import { listSuggestions, resolveSuggestion } from "./suggestions";

export function SuggestionList({ editor, canResolve }: { editor: Editor; canResolve: boolean }) {
  const suggestions = useEditorState({
    editor,
    selector: ({ editor: e }) => listSuggestions(e.state.doc),
  });
  if (suggestions.length === 0) return null;

  const resolve = (id: string, accept: boolean) =>
    editor.view.dispatch(resolveSuggestion(editor.state, id, accept));

  return (
    <ul aria-label="Suggestions" className="space-y-2 border-b border-zinc-200 p-3 text-sm">
      {suggestions.map((s) => (
        <li key={s.id} className="rounded-lg border border-zinc-200 p-3">
          <p className="font-medium">{s.authorName}</p>
          {s.deleted && (
            <p className="break-words">
              Delete: <span className="text-red-700 line-through">{s.deleted}</span>
            </p>
          )}
          {s.inserted && (
            <p className="break-words">
              Add: <span className="text-emerald-700 underline">{s.inserted}</span>
            </p>
          )}
          {canResolve && (
            <div className="mt-2 flex gap-2">
              <button type="button" className={button.primary} onClick={() => resolve(s.id, true)}>
                Accept
              </button>
              <button type="button" className={button.secondary} onClick={() => resolve(s.id, false)}>
                Reject
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
