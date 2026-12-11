import { describe, expect, it } from "vitest";

import { suggestEmailDomain } from "./email-domain-suggestion";

describe("suggestEmailDomain", () => {
  it.each([
    ["someone+qa2@gnail.com", "someone+qa2@gmail.com"],
    ["someone@gmail.con", "someone@gmail.com"],
    ["someone@gmial.com", "someone@gmail.com"],
    ["someone@gmai.com", "someone@gmail.com"],
    ["someone@gmailcom", "someone@gmail.com"],
    ["someone@hotmial.com", "someone@hotmail.com"],
    ["someone@yahoo.co.pj", "someone@yahoo.co.jp"],
    ["someone@docomo.ne.pj", "someone@docomo.ne.jp"],
    ["someone@icloud.co", "someone@icloud.com"],
  ])("%s を直す", (typed, expected) => {
    expect(suggestEmailDomain(typed)).toBe(expected);
  });

  it("ドメインは大文字小文字を区別せず、@ より前は入力のとおりに返す", () => {
    expect(suggestEmailDomain("  Some.One@GNAIL.com ")).toBe(
      "Some.One@gmail.com",
    );
  });

  it.each([
    "someone@gmail.com",
    "someone@yahoo.co.jp",
    "someone@ymail.com",
    "someone@mail.com",
    "someone@me.com",
    "someone@mac.com",
    "someone@example.com",
    "someone@company.co.jp",
    "someone@gmail.co.uk.example",
  ])("%s はそのまま（候補を出さない）", (typed) => {
    expect(suggestEmailDomain(typed)).toBeUndefined();
  });

  it.each(["", "someone", "someone@", "@gmail.com"])(
    "書きかけの %j には候補を出さない",
    (typed) => {
      expect(suggestEmailDomain(typed)).toBeUndefined();
    },
  );
});
