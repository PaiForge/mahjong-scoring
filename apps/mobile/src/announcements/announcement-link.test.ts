import { describe, expect, it } from "vitest";

import { resolveAnnouncementLink } from "./announcement-link";

const SITE = "https://example.test";

describe("resolveAnnouncementLink", () => {
  it("日本語はブラウザで開く web の URL に言語の接頭辞を付けない", () => {
    expect(resolveAnnouncementLink("/leaderboard?x=1", SITE, "ja")).toEqual({
      kind: "browser",
      url: `${SITE}/leaderboard?x=1`,
    });
  });

  it("英語はブラウザで開く web のページを /en の URL にする", () => {
    expect(resolveAnnouncementLink("/leaderboard?x=1", SITE, "en")).toEqual({
      kind: "browser",
      url: `${SITE}/en/leaderboard?x=1`,
    });
    expect(resolveAnnouncementLink(`${SITE}/terms`, SITE, "en")).toEqual({
      kind: "browser",
      url: `${SITE}/en/terms`,
    });
    expect(resolveAnnouncementLink("/reference/demo", SITE, "en")).toEqual({
      kind: "browser",
      url: `${SITE}/en/reference/demo`,
    });
  });

  it("英語でもアプリの中で開くパスは言語を持たない", () => {
    expect(resolveAnnouncementLink("/lessons/jantou-fu", SITE, "en")).toEqual({
      kind: "app",
      path: "/lessons/jantou-fu",
    });
    expect(resolveAnnouncementLink(`${SITE}/dashboard`, SITE, "en")).toEqual({
      kind: "app",
      path: "/",
    });
  });

  it("英語でも外のサイトの URL は変えず、価格・特商法はリンクにしない", () => {
    expect(resolveAnnouncementLink("https://other.test/a", SITE, "en")).toEqual(
      { kind: "browser", url: "https://other.test/a" },
    );
    expect(resolveAnnouncementLink("/plan", SITE, "en")).toEqual({
      kind: "text",
    });
    expect(resolveAnnouncementLink(`${SITE}/tokushoho`, SITE, "en")).toEqual({
      kind: "text",
    });
  });

  it("アプリに同じ画面があるパスはアプリで開く", () => {
    expect(resolveAnnouncementLink("/lessons/jantou-fu", SITE, "ja")).toEqual({
      kind: "app",
      path: "/lessons/jantou-fu",
    });
  });

  it("サイト自身の URL もパスと同じに扱う", () => {
    expect(resolveAnnouncementLink(`${SITE}/practice?x=1`, SITE, "ja")).toEqual(
      {
        kind: "app",
        path: "/practice?x=1",
      },
    );
  });

  it("アプリに無いパスは web のページをブラウザで開く", () => {
    expect(resolveAnnouncementLink("/leaderboard", SITE, "ja")).toEqual({
      kind: "browser",
      url: `${SITE}/leaderboard`,
    });
  });

  it("先頭が同じでも別の語のパスはアプリで開かない", () => {
    expect(resolveAnnouncementLink("/lessons-old", SITE, "ja").kind).toBe(
      "browser",
    );
  });

  it("外のサイトはそのままブラウザに渡す", () => {
    expect(resolveAnnouncementLink("https://other.test/a", SITE, "ja")).toEqual(
      {
        kind: "browser",
        url: "https://other.test/a",
      },
    );
  });

  it("プロトコル相対の URL はパスとして扱わない", () => {
    expect(resolveAnnouncementLink("//other.test/lessons", SITE, "ja")).toEqual(
      {
        kind: "browser",
        url: "//other.test/lessons",
      },
    );
  });

  it("置き場所の違う画面はアプリのパスに読み替える", () => {
    expect(
      resolveAnnouncementLink("/reference/score-table", SITE, "ja"),
    ).toEqual({
      kind: "app",
      path: "/score-table",
    });
    expect(resolveAnnouncementLink(`${SITE}/dashboard`, SITE, "ja")).toEqual({
      kind: "app",
      path: "/",
    });
    expect(resolveAnnouncementLink("/dojo/ranks", SITE, "ja")).toEqual({
      kind: "app",
      path: "/dojo",
    });
  });

  it("リファレンスはアプリにある画面だけアプリで開く", () => {
    expect(resolveAnnouncementLink("/reference", SITE, "ja").kind).toBe("app");
    expect(resolveAnnouncementLink("/reference/yaku", SITE, "ja").kind).toBe(
      "app",
    );
    expect(
      resolveAnnouncementLink("/reference/glossary/fu", SITE, "ja").kind,
    ).toBe("app");
    expect(resolveAnnouncementLink("/reference/demo", SITE, "ja")).toEqual({
      kind: "browser",
      url: `${SITE}/reference/demo`,
    });
  });

  it("本日の問題・設定・マイページのアプリにある画面はアプリで開く", () => {
    for (const path of [
      "/daily-problem",
      "/daily-problem/sanma",
      "/preferences",
      "/preferences/yaku-order",
      "/preferences#renpuu",
      "/mypage",
      "/mypage/challenges",
      "/mypage/challenges/results?period=7d",
      "/mypage/account",
      "/mypage/account/delete",
      "/mypage/notifications",
    ]) {
      expect(resolveAnnouncementLink(path, SITE, "ja")).toEqual({
        kind: "app",
        path,
      });
    }
    expect(resolveAnnouncementLink("/en/mypage", SITE, "en")).toEqual({
      kind: "app",
      path: "/mypage",
    });
  });

  it("マイページの下でも web だけのページはブラウザで開く", () => {
    for (const path of [
      "/mypage/profile/edit",
      "/mypage/setup-username",
      "/mypage-old",
    ]) {
      expect(resolveAnnouncementLink(path, SITE, "ja")).toEqual({
        kind: "browser",
        url: `${SITE}${path}`,
      });
    }
  });

  it("手牌パターンの解説は、解説を持つ形だけアプリで開く", () => {
    expect(
      resolveAnnouncementLink("/lessons/patterns/pinfu-kuzure", SITE, "ja"),
    ).toEqual({ kind: "app", path: "/lessons/patterns/pinfu-kuzure" });
    expect(
      resolveAnnouncementLink(
        `${SITE}/lessons/patterns/pinfu-kuzure#table`,
        SITE,
        "ja",
      ),
    ).toEqual({ kind: "app", path: "/lessons/patterns/pinfu-kuzure#table" });
    // この版のアプリが本文を持たない形・一覧の無い置き場所そのもの・その下のパスは、
    // レッスンの先頭一致（/lessons）でアプリに送らない
    for (const path of [
      "/lessons/patterns/kata-agari",
      "/lessons/patterns/unknown",
      "/lessons/patterns",
      "/lessons/patterns/pinfu-kuzure/extra",
    ]) {
      expect(resolveAnnouncementLink(path, SITE, "ja")).toEqual({
        kind: "browser",
        url: `${SITE}${path}`,
      });
    }
  });

  it("辞書の無い英語では、手牌パターンの解説をアプリで開かない", () => {
    expect(
      resolveAnnouncementLink("/lessons/patterns/pinfu-kuzure", SITE, "en"),
    ).toEqual({
      kind: "browser",
      url: `${SITE}/en/lessons/patterns/pinfu-kuzure`,
    });
    // レッスンは英語でもアプリで開く（解説だけの規則）
    expect(resolveAnnouncementLink("/lessons/machi-fu", SITE, "en").kind).toBe(
      "app",
    );
  });

  it("価格・特商法のページはリンクにしない", () => {
    for (const href of [
      "/plan",
      "/plan?from=announcement",
      `${SITE}/tokushoho`,
      "/mypage/plan",
    ]) {
      expect(resolveAnnouncementLink(href, SITE, "ja")).toEqual({
        kind: "text",
      });
    }
    expect(resolveAnnouncementLink("/planet", SITE, "ja").kind).toBe("browser");
  });
});

describe("言語付きのお知らせリンク", () => {
  it.each([
    "/en/plan",
    "/en/tokushoho",
    "/en/mypage/plan?status=success",
    "/ja/plan",
  ])("%s でも購入ページへの導線を除外する", (path) => {
    expect(resolveAnnouncementLink(path, SITE, "en")).toEqual({ kind: "text" });
    expect(resolveAnnouncementLink(`${SITE}${path}`, SITE, "en")).toEqual({
      kind: "text",
    });
  });
  it("英語の教材 URL をアプリの同じ画面で開く", () => {
    expect(
      resolveAnnouncementLink(
        `${SITE}/en/lessons/jantou-fu?x=1#quiz`,
        SITE,
        "en",
      ),
    ).toEqual({ kind: "app", path: "/lessons/jantou-fu?x=1#quiz" });
    expect(
      resolveAnnouncementLink("/en/reference/score-table", SITE, "en"),
    ).toEqual({ kind: "app", path: "/score-table" });
    expect(resolveAnnouncementLink("/en?x=1", SITE, "en")).toEqual({
      kind: "app",
      path: "/?x=1",
    });
  });
  it("外部サイトの英語 URL は変えない", () => {
    expect(
      resolveAnnouncementLink("https://outside.test/en/plan", SITE, "en"),
    ).toEqual({ kind: "browser", url: "https://outside.test/en/plan" });
    expect(resolveAnnouncementLink("/english", SITE, "en")).toEqual({
      kind: "browser",
      url: `${SITE}/en/english`,
    });
  });
});
