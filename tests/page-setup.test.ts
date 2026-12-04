import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { copyDocument, createDocument, getDocument, updateDocument } from "@/lib/documents";
import {
  buildPrintPageCss,
  inchesToPx,
  normalizePageSettings,
  pageContainerStyle,
  pxToInches,
  samePageSettings,
} from "@/components/editor/pageSetup";

describe("pageSetup helpers", () => {
  it("resolves Letter, A4, and Legal dimensions in portrait and landscape", () => {
    expect(normalizePageSettings(undefined)).toMatchObject({
      paperSize: "letter",
      orientation: "portrait",
      widthPx: 816,
      heightPx: 1056,
      marginTop: 96,
      marginBottom: 96,
      marginLeft: 96,
      marginRight: 96,
    });

    expect(normalizePageSettings({ paperSize: "a4", orientation: "portrait", marginLeft: 96, marginRight: 96 })).toMatchObject({
      paperSize: "a4",
      orientation: "portrait",
      widthPx: 794,
      heightPx: 1123,
      cssSize: "A4",
    });

    expect(normalizePageSettings({ paperSize: "letter", orientation: "landscape", marginLeft: 96, marginRight: 96 })).toMatchObject({
      widthPx: 1056,
      heightPx: 816,
    });

    expect(normalizePageSettings({ paperSize: "legal", orientation: "landscape", marginLeft: 96, marginRight: 96 })).toMatchObject({
      widthPx: 1344,
      heightPx: 816,
    });
  });

  it("produces CSS variables for screen canvas and @page print rules", () => {
    const settings = {
      paperSize: "a4" as const,
      orientation: "landscape" as const,
      marginTop: 48,
      marginBottom: 72,
      marginLeft: 120,
      marginRight: 144,
    };

    const style = pageContainerStyle(settings) as Record<string, string>;
    expect(style["--page-width"]).toBe("1123px");
    expect(style["--page-min-height"]).toBe("794px");
    expect(style["--margin-top"]).toBe("48px");
    expect(style["--margin-bottom"]).toBe("72px");
    expect(style["--print-margin-left"]).toBe("120px");
    expect(style["--print-margin-right"]).toBe("144px");

    expect(buildPrintPageCss(settings)).toBe(
      "@page { size: A4 landscape; margin: 0.5000in 0 0.7500in 0; }",
    );
  });

  it("converts between inches and pixels and compares settings consistently", () => {
    expect(pxToInches(96)).toBe("1");
    expect(pxToInches(48)).toBe("0.5");
    expect(inchesToPx("1.5")).toBe(144);
    expect(inchesToPx("-1")).toBeNull();

    expect(
      samePageSettings(
        { marginLeft: 96, marginRight: 96 },
        {
          paperSize: "letter",
          orientation: "portrait",
          marginTop: 96,
          marginBottom: 96,
          marginLeft: 96,
          marginRight: 96,
        },
      ),
    ).toBe(true);
  });
});

describe("pageSetup persistence", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("saves full page setup per document and preserves it across ruler updates and copies", async () => {
    const [alice] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Page Setup Doc" });

    const updated = await updateDocument(alice, doc.id, {
      pageSettings: {
        paperSize: "a4",
        orientation: "landscape",
        marginTop: 48,
        marginBottom: 72,
        marginLeft: 120,
        marginRight: 120,
      },
    });
    expect(updated.pageSettings).toMatchObject({
      paperSize: "a4",
      orientation: "landscape",
      marginTop: 48,
      marginBottom: 72,
      marginLeft: 120,
      marginRight: 120,
    });

    // Ruler drag updates only marginLeft/marginRight without wiping paperSize/orientation/top/bottom
    const afterRuler = await updateDocument(alice, doc.id, {
      pageSettings: { marginLeft: 64, marginRight: 96 },
    });
    expect(afterRuler.pageSettings).toMatchObject({
      paperSize: "a4",
      orientation: "landscape",
      marginTop: 48,
      marginBottom: 72,
      marginLeft: 64,
      marginRight: 96,
    });

    const reloaded = await getDocument(alice, doc.id);
    expect(reloaded?.pageSettings).toEqual(afterRuler.pageSettings);

    const copied = await copyDocument(alice, doc.id);
    expect(copied.pageSettings).toEqual(afterRuler.pageSettings);
  });
});
