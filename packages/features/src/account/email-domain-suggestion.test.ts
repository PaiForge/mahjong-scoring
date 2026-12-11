import { describe, expect, it } from "vitest";

import { suggestEmailDomain } from "./email-domain-suggestion";

// 打ち間違いの判定そのものはパッケージのテストが持つ。ここではこのアプリが選んだ
// プリセット（世界の大手・日本のプロバイダ・携帯のキャリア）を固定する
describe("suggestEmailDomain", () => {
  it.each([
    ["someone@gnail.com", "someone@gmail.com"],
    ["someone@yahoo.co.pj", "someone@yahoo.co.jp"],
    ["someone@docomo.ne.pj", "someone@docomo.ne.jp"],
    ["someone@ezweb.ne.pj", "someone@ezweb.ne.jp"],
    ["someone@sofbank.ne.jp", "someone@softbank.ne.jp"],
  ])("%s を直す", (typed, expected) => {
    expect(suggestEmailDomain(typed)).toBe(expected);
  });

  it.each([
    "someone@gmail.com",
    "someone@docomo.ne.jp",
    "someone@ymail.com",
    "someone@example.com",
    // スペインのプリセットは選ばない
    "someone@hotmial.es",
  ])("%s には候補を出さない", (typed) => {
    expect(suggestEmailDomain(typed)).toBeUndefined();
  });

  it("書きかけのアドレスには候補を出さない", () => {
    expect(suggestEmailDomain("someone@")).toBeUndefined();
  });
});
