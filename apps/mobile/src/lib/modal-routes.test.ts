import { describe, expect, it } from "vitest";

import { isAccountHref, trailingModalCount } from "./modal-routes";

const routes = (...names: string[]) => names.map((name) => ({ name }));

describe("trailingModalCount", () => {
  it("いちばん上が通常の画面なら 0", () => {
    expect(
      trailingModalCount(routes("(tabs)", "practice/[slug]/index"), 1),
    ).toBe(0);
  });

  it("いちばん上から下へ連なるモーダルだけを数える", () => {
    expect(
      trailingModalCount(
        routes(
          "(tabs)",
          "(session)",
          "practice/[slug]/index",
          "(account)",
          "reference/glossary/[slug]",
        ),
        4,
      ),
    ).toBe(2);
  });

  it("全部がモーダルなら全部を数える（ディープリンクで直接開いたとき）", () => {
    expect(
      trailingModalCount(routes("(account)", "announcements/[slug]"), 1),
    ).toBe(2);
  });

  it("今見えている位置より上（先読み等）は数えない", () => {
    expect(trailingModalCount(routes("(tabs)", "(session)"), 0)).toBe(0);
  });

  it("空の列は 0", () => {
    expect(trailingModalCount([], -1)).toBe(0);
  });
});

describe("isAccountHref", () => {
  it("認証・ユーザー名の設定・プラン・設定とその下のパスは真", () => {
    expect(isAccountHref("/sign-in?redirect=%2Fdojo")).toBe(true);
    expect(isAccountHref("/sign-up")).toBe(true);
    expect(isAccountHref("/sign-up/verify-email")).toBe(true);
    expect(isAccountHref("/forgot-password")).toBe(true);
    expect(isAccountHref("/mypage/setup-username")).toBe(true);
    expect(isAccountHref("/mypage/plan#top")).toBe(true);
    expect(isAccountHref("/preferences?item=dora")).toBe(true);
    expect(isAccountHref("/preferences/yaku-order")).toBe(true);
  });

  it("マイページとその奥の画面は通常の画面なので偽", () => {
    expect(isAccountHref("/mypage")).toBe(false);
    expect(isAccountHref("/mypage/challenges?board=x")).toBe(false);
    expect(isAccountHref("/mypage/account/delete")).toBe(false);
    expect(isAccountHref("/leaderboard")).toBe(false);
  });

  it("それ以外と、名前の先頭だけが同じパスは偽", () => {
    expect(isAccountHref("/")).toBe(false);
    expect(isAccountHref("/practice/jantou-fu")).toBe(false);
    expect(isAccountHref("/sign-in-x")).toBe(false);
    expect(isAccountHref("/mypage/plans")).toBe(false);
    expect(isAccountHref("/dojo/ranks/kyu-5")).toBe(false);
  });
});
