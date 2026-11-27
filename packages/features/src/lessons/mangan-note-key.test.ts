import { HIGH_SCORES } from "@mahjong-scoring/core";
import { messages } from "@mahjong-scoring/messages/ja";
import { describe, expect, it } from "vitest";

import { manganNoteKeyOf } from "./mangan-note-key";

describe("manganNoteKeyOf", () => {
  it("名前キーの先頭を大文字にして note を前に付ける", () => {
    expect(manganNoteKeyOf("haneman")).toBe("noteHaneman");
    expect(manganNoteKeyOf("mangan")).toBe("noteMangan");
  });

  it("早見表のすべての行が辞書にある備考キーを引く", () => {
    const table: Record<string, string> = messages.manganScoreTable;
    for (const row of HIGH_SCORES) {
      expect(table[manganNoteKeyOf(row.nameKey)]).toBeTypeOf("string");
    }
  });
});
