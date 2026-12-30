import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { ScoreTable } from "./score-table";

// 補間した値（合計）まで見るので、キーと値を並べて返すスタブを使う
vi.mock("next-intl", () => {
  const t = (key: string, values?: Record<string, string>) =>
    values === undefined ? key : `${key}(${Object.values(values).join(",")})`;
  return { useTranslations: () => t, useLocale: () => "ja" };
});
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

/** 符の行（見出しセルの文字が一致する行） */
function fuRow(fu: string): HTMLElement {
  const row = screen
    .getAllByRole("row")
    .find((r) => r.querySelector("td")?.textContent === fu);
  if (!row) throw new Error(`${fu}符の行が無い`);
  return row;
}

describe("ScoreTable の三麻の表示", () => {
  it("既定は四麻で、合計も三麻の脚注も出さない", () => {
    render(<ScoreTable initialWinType="tsumo" />);

    expect(screen.queryByText("sanma.tsumoNote")).toBeNull();
    expect(screen.queryByText("sanma.status")).toBeNull();
    expect(screen.queryByText(/sanma\.cellTotal/)).toBeNull();
    expect(screen.getAllByText(/kiriageManganStatus/).length).toBeGreaterThan(
      0,
    );
  });

  it("三麻のツモは、1 人ぶんの数字を変えずにセルへ 2 人ぶんの合計を添える", () => {
    render(<ScoreTable initialWinType="tsumo" />);
    press("tableFormat.sanma");

    // 子の 30符1翻ツモは 300/500。三麻の合計は 300 + 500
    const cell = within(fuRow("30")).getAllByRole("cell")[1]!;
    expect(cell.textContent).toContain("300");
    expect(cell.textContent).toContain("500");
    expect(cell.textContent).toContain("sanma.cellTotal(800)");
    expect(screen.getByText("sanma.tsumoNote")).toBeDefined();
  });

  it("三麻の表は切り上げ満貫の脚注の代わりに、ルールの名札と説明への入口を出す", () => {
    render(<ScoreTable initialTableFormat="sanma" />);

    expect(screen.queryAllByText(/kiriageManganStatus/)).toEqual([]);
    expect(screen.getByText("sanma.status")).toBeDefined();
    // ロンは四麻と同じなので合計を添えない
    expect(screen.queryByText(/sanma\.cellTotal/)).toBeNull();

    press("sanma.help.open");
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("満貫以上のツモは合計の列に、三麻の合計と四麻の合計を並べる", () => {
    render(
      <ScoreTable
        initialTableFormat="sanma"
        initialWinType="tsumo"
        initialViewMode="high_score"
      />,
    );

    expect(screen.getByText("sanma.total")).toBeDefined();
    const mangan = screen.getByText("mangan").closest("tr")!;
    expect(mangan.textContent).toContain("6000");
    expect(mangan.textContent).toContain("sanma.yonmaTotal(8000)");
  });
});
