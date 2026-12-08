import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { render } from "@/test/intl-render";

import { messages } from "@mahjong-scoring/messages/ja";
import type { ActivityDayEntry } from "@mahjong-scoring/features/mypage/activity-summary";

import { ActivityBreakdown } from "./activity-breakdown";

// 2026-12-05（土）12:00 JST。今週は 11/30（月）から
const NOW = "2026-12-05T03:00:00.000Z";

/**
 * 実際の辞書（日本語の辞書）で描画する。`practice.practices.<key>` は
 * `title` / `shortTitle` / `description` を持つオブジェクトで、末端まで
 * 指定しないと next-intl が訳文ではなくキーのパスを描画する。テスト用の
 * 平坦なメッセージを渡すとその失敗が再現しないため、本物の辞書を使う。
 */
function renderBreakdown(
  days: readonly ActivityDayEntry[],
  isDaySelected = false,
) {
  render(
    <ActivityBreakdown
      days={days}
      isDaySelected={isDaySelected}
      recentDaysCount={7}
      now={NOW}
      locale="ja"
    />,
  );
}

describe("ActivityBreakdown", () => {
  it("練習種別を日本語の練習名で、キーのパスを露出せずに出す", () => {
    renderBreakdown([
      {
        date: "2026-12-04",
        exp: 30,
        expByMenuType: { jantou_fu: 20, machi_fu: 10 },
      },
    ]);

    expect(screen.getByText("雀頭の符")).toBeDefined();
    expect(screen.getByText("待ちの符")).toBeDefined();
    expect(screen.queryByText(/practice\.practices\./)).toBeNull();
  });

  it("日々を合算し、レジストリに無い種別は「その他」に合算して末尾に出す", () => {
    renderBreakdown([
      { date: "2026-12-03", exp: 10, expByMenuType: { jantou_fu: 10 } },
      {
        date: "2026-12-04",
        exp: 28,
        expByMenuType: { jantou_fu: 20, not_a_menu: 5, unknown: 3 },
      },
    ]);

    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "雀頭の符30 経験値",
      `${messages.mypage.heatmap.otherMenuTypes}8 経験値`,
    ]);
    expect(screen.queryByText(/not_a_menu|unknown/)).toBeNull();
  });

  it("練習の行はその練習のマイレコードを、経験値のある期間で開く", () => {
    renderBreakdown([
      { date: "2026-11-29", exp: 10, expByMenuType: { yaku_han: 10 } },
      { date: "2026-12-04", exp: 20, expByMenuType: { jantou_fu: 20 } },
    ]);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/mypage/challenges?menu=jantou_fu&period=thisWeek",
      "/mypage/challenges?menu=yaku_han&period=lastWeek",
    ]);
  });

  it("昇級試験の行はリンクにしない（マイレコードが扱わない）", () => {
    renderBreakdown([
      { date: "2026-12-04", exp: 50, expByMenuType: { mangan_exam: 50 } },
    ]);

    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("活動が無ければ、日を選んでいるかで文言を変える", () => {
    renderBreakdown([{ date: "2026-12-04", exp: 0, expByMenuType: {} }]);
    expect(
      screen.getByText(
        messages.mypage.heatmap.noActivityLastDays.replace("{days}", "7"),
      ),
    ).toBeDefined();
  });

  it("選んだ日に活動が無ければその日の文言", () => {
    renderBreakdown([{ date: "2026-12-04", exp: 0, expByMenuType: {} }], true);
    expect(screen.getByText(messages.mypage.heatmap.noActivity)).toBeDefined();
  });
});
