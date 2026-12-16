import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { YakuPracticeSheet } from "./yaku-practice-sheet";
import { YakuCheatsheetModal } from "./yaku-cheatsheet-modal";
import { source } from "../../_hooks/use-practice-quota";

vi.mock(
  "next-intl",
  async () => await import("../../_lib/yaku-names-intl-mock"),
);
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("../../_hooks/use-practice-quota", () => ({
  refreshAgariQuota: vi.fn(),
  source: { peek: vi.fn(), ask: vi.fn() },
}));
afterEach(() => vi.unstubAllGlobals());
it("早見表から最終の1問を開き、残り0でも解説と戻る操作を残す", async () => {
  const quota = {
    remaining: 1,
    limit: 5,
    signedIn: true,
    allowed: true,
    benefits: [],
  };
  vi.mocked(source.peek)
    .mockResolvedValueOnce(quota)
    .mockResolvedValue({ ...quota, allowed: false, remaining: 0 });
  vi.mocked(source.ask).mockResolvedValue({
    kind: "answer",
    answer: { ...quota, remaining: 0 },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json([agariInput(suuankouTankiAgariPayload())])),
  );
  const close = vi.fn();
  render(
    <YakuPracticeContext.Provider
      value={{
        Sheet: YakuPracticeSheet,
        mode: {
          requireYaku: true,
          requireHanFu: true,
          exactHan: true,
          requireFuForMangan: true,
        },
      }}
    >
      <YakuCheatsheetModal
        isOpen
        onClose={close}
        focusedYakuName="四暗刻"
        markedYakuNames={["四暗刻"]}
      />
    </YakuPracticeContext.Provider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "start" }));
  fireEvent.click(await screen.findByRole("button", { name: "reveal" }));
  await waitFor(() => expect(screen.getByText("exhausted")).toBeDefined());
  expect(screen.getByText("result")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "back" }));
  expect(close).toHaveBeenCalledTimes(1);
  expect(source.ask).toHaveBeenCalledTimes(1);
});
