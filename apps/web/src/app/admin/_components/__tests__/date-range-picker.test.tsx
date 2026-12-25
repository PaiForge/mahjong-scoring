import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DateRangePicker } from "../date-range-picker";

const labels = {
  from: "開始日",
  to: "終了日",
  presets: "期間のプリセット",
  today: "本日",
  yesterday: "昨日",
  past7days: "過去7日",
  past28days: "過去28日",
  past90days: "過去90日",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // UTC ではまだ 12/25。日付は JST で切る
  vi.setSystemTime(new Date("2026-12-26T00:30:00+09:00"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderPicker(startDate: string, endDate: string) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  render(
    <NuqsTestingAdapter onUrlUpdate={onUrlUpdate} hasMemory>
      <DateRangePicker
        startDate={startDate}
        endDate={endDate}
        labels={labels}
      />
    </NuqsTestingAdapter>,
  );
  return onUrlUpdate;
}

describe("DateRangePicker のプリセット", () => {
  it.each([
    ["本日", "2026-12-26", "2026-12-26"],
    ["昨日", "2026-12-25", "2026-12-25"],
    ["過去28日", "2026-11-29", "2026-12-26"],
  ])("%s は %s 〜 %s を URL に書く", async (name, from, to) => {
    const onUrlUpdate = renderPicker("2026-01-01", "2026-01-02");

    fireEvent.click(screen.getByRole("button", { name }));

    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const params = onUrlUpdate.mock.lastCall?.[0].searchParams;
    expect(params?.get("from")).toBe(from);
    expect(params?.get("to")).toBe(to);
  });

  it("選んでいる期間のプリセットだけを押した状態にする", () => {
    renderPicker("2026-12-25", "2026-12-25");

    const pressed = screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-pressed") === "true");
    expect(pressed.map((button) => button.textContent)).toEqual(["昨日"]);
  });
});
