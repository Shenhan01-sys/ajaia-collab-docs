import type { Editor } from "@tiptap/react";

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
}

export interface WordCountReport {
  hasSelection: boolean;
  selection: TextStats | null;
  document: TextStats;
}

/** Computes word, character, and non-whitespace character counts from plain text. */
export function countTextStats(wordText: string, charText = wordText): TextStats {
  const trimmed = wordText.trim();
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    characters: charText.length,
    charactersNoSpaces: charText.replace(/\s/g, "").length,
  };
}

/** Measures document and (when non-empty) current selection stats for the editor. */
export function getWordCountReport(editor: Editor): WordCountReport {
  const { doc, selection } = editor.state;
  const docStats = countTextStats(
    doc.textBetween(0, doc.content.size, " ", " "),
    doc.textBetween(0, doc.content.size, undefined, " "),
  );
  const hasSelection = !selection.empty;
  const selectionStats = hasSelection
    ? countTextStats(
        doc.textBetween(selection.from, selection.to, " ", " "),
        doc.textBetween(selection.from, selection.to, undefined, " "),
      )
    : null;
  return {
    hasSelection,
    selection: selectionStats,
    document: docStats,
  };
}
