import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KpiOverview, type KpiMetric } from "../kpi-overview";

afterEach(cleanup);

const EMPTY = { averagePerDay: undefined, daily: [], previousDaily: [] };

const metrics: readonly KpiMetric[] = [
  {
    key: "activeUsers",
    label: "アクティブユーザー",
    series: { ...EMPTY, total: 3, previousTotal: 2 },
    average: "1.5 / 日",
    chartTitle: "アクティブユーザーの日次推移",
    chartNotes: [],
    links: [{ href: "/admin/lessons", label: "レッスン完了状況" }],
    detail: <p>利用の頻度</p>,
  },
  {
    key: "newUsers",
    label: "新規ユーザー",
    series: { ...EMPTY, total: 4, previousTotal: 0 },
    average: undefined,
    chartTitle: "新規ユーザーの日次推移",
    chartNotes: [],
    links: [],
    detail: <p>登録の進み具合</p>,
  },
];

function renderOverview(searchParams = "") {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  render(
    <NuqsTestingAdapter
      searchParams={searchParams}
      onUrlUpdate={onUrlUpdate}
      hasMemory
    >
      <KpiOverview
        metrics={metrics}
        labels={{
          thisPeriod: "選択した期間",
          previousPeriod: "直前の期間",
          noComparison: "比較なし",
          noData: "データがありません",
          relatedPages: "関連するページ",
        }}
      />
    </NuqsTestingAdapter>,
  );
  return onUrlUpdate;
}

const heading = () => screen.getByRole("heading").textContent;

describe("KpiOverview", () => {
  it("先頭の KPI で開き、増減と比べられないことをカードに出す", () => {
    renderOverview();

    expect(heading()).toBe("アクティブユーザーの日次推移");
    expect(
      screen.getByRole("button", { name: /アクティブユーザー/ }).textContent,
    ).toContain("+50.0%");
    expect(
      screen.getByRole("button", { name: /新規ユーザー/ }).textContent,
    ).toContain("比較なし");
  });

  it("カードを押すと推移・リンク・内訳が切り替わり、URL に残る", async () => {
    const onUrlUpdate = renderOverview();

    fireEvent.click(screen.getByRole("button", { name: /新規ユーザー/ }));

    expect(heading()).toBe("新規ユーザーの日次推移");
    expect(screen.queryByText("登録の進み具合")).not.toBeNull();
    expect(screen.queryByText("利用の頻度")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("kpi")).toBe(
      "newUsers",
    );
  });

  it("URL の KPI を開き、知らない値なら先頭に戻す", () => {
    renderOverview("?kpi=newUsers");
    expect(heading()).toBe("新規ユーザーの日次推移");
    cleanup();

    renderOverview("?kpi=nope");
    expect(heading()).toBe("アクティブユーザーの日次推移");
  });
});
