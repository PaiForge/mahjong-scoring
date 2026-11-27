import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import { messages } from "@mahjong-scoring/messages/ja";
import { describe, expect, it } from "vitest";

import { PREFERENCE_ANCHORS } from "./preference-anchors";
import {
  RULE_SETTING_ANCHORS,
  RULE_SETTING_TOGGLES,
} from "./rule-setting-toggles";

describe("RULE_SETTING_TOGGLES", () => {
  it("ルール設定のすべての項目を 1 度ずつ並べる", () => {
    expect(RULE_SETTING_TOGGLES.map(({ field }) => field).sort()).toEqual(
      Object.keys(DEFAULT_RULE_SETTINGS).sort(),
    );
  });

  it("各行の見出しと説明が辞書にある", () => {
    const keys = Object.keys(messages.settings);
    for (const { messageKey } of RULE_SETTING_TOGGLES) {
      expect(keys).toContain(`${messageKey}Title`);
      expect(keys).toContain(`${messageKey}Description`);
    }
  });
});

describe("RULE_SETTING_ANCHORS", () => {
  it("アンカーを付ける項目は設定画面に並ぶトグルにある", () => {
    const fields: readonly string[] = RULE_SETTING_TOGGLES.map(
      ({ field }) => field,
    );
    for (const field of Object.keys(RULE_SETTING_ANCHORS)) {
      expect(fields).toContain(field);
    }
  });

  it("ダブル役満・複合役満の採否は設定群の先頭項目にだけアンカーを付ける", () => {
    expect(RULE_SETTING_ANCHORS).toEqual({
      renfonpaiAs4Fu: PREFERENCE_ANCHORS.renfonpai,
      kiriageMangan: PREFERENCE_ANCHORS.kiriageMangan,
      suuankouTankiDouble: PREFERENCE_ANCHORS.doubleYakuman,
    });
  });
});
