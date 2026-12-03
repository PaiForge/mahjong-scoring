import { screen, waitFor } from "@testing-library/react";
import { render } from "@/test/intl-render";
import { beforeEach, expect, it, vi } from "vitest";
import { PlanBenefit } from "@mahjong-scoring/features/billing/plans";
import { PracticeEntryQuota } from "./practice-entry-quota";
import { peekPracticeQuota } from "../_actions/begin-practice-question";

vi.mock("../_actions/begin-practice-question", () => ({
  peekPracticeQuota: vi.fn(),
}));
const result = {
  success: true as const,
  allowed: true,
  remaining: 3,
  limit: 5,
  signedIn: true,
  benefits: [],
};
beforeEach(() => {
  vi.mocked(peekPracticeQuota).mockReset();
});
function show() {
  return render(<PracticeEntryQuota menu="agari-score" />);
}
it("残量を消費せずに表示する", async () => {
  vi.mocked(peekPracticeQuota).mockResolvedValue(result);
  show();
  await screen.findByText("今日の無料分：残り 3 / 5 問");
  expect(peekPracticeQuota).toHaveBeenCalledWith("agari-score");
  expect(
    screen
      .getByRole("link", { name: "Proなら回数無制限" })
      .getAttribute("href"),
  ).toBe("/plan");
});
it("未ログインで使い切った場合は回復とログインによる増枠を案内する", async () => {
  vi.mocked(peekPracticeQuota).mockResolvedValue({
    ...result,
    remaining: 0,
    limit: 1,
    allowed: false,
    signedIn: false,
  });
  show();
  await screen.findByText("本日の無料分は終了しました");
  expect(screen.getByText("毎日 0:00（日本時間）に回復します")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "ログインすると1日 5 問まで無料" })
      .getAttribute("href"),
  ).toBe("/sign-in");
});
it.each([true, false])(
  "無制限では販売案内を出さず、Proの有無を正しく表示する: %s",
  async (pro) => {
    vi.mocked(peekPracticeQuota).mockResolvedValue({
      ...result,
      remaining: "unlimited",
      limit: "unlimited",
      benefits: pro ? [PlanBenefit.UnlimitedPractice] : [],
    });
    show();
    await screen.findByText(
      pro ? "回数無制限で練習できます" : "回数制限なしで練習できます",
    );
    expect(screen.queryByText("Pro") !== null).toBe(pro);
    expect(screen.queryByRole("link")).toBeNull();
  },
);
it.each([
  { planBadge: "vip", shown: "VIP", hidden: "Pro" },
  { planBadge: "pro", shown: "Pro", hidden: "VIP" },
  { planBadge: undefined, shown: "Pro", hidden: "VIP" },
] as const)(
  "回数無制限の帯は Pro の出どころのラベルを出す（ラベルが無ければ Pro）: $planBadge",
  async ({ planBadge, shown, hidden }) => {
    vi.mocked(peekPracticeQuota).mockResolvedValue({
      ...result,
      remaining: "unlimited",
      limit: "unlimited",
      benefits: [PlanBenefit.UnlimitedPractice],
      ...(planBadge === undefined ? {} : { planBadge }),
    });
    show();
    await screen.findByText("回数無制限で練習できます");
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.queryByText(hidden)).toBeNull();
  },
);
it("取得失敗を残量ゼロとして扱わない", async () => {
  vi.mocked(peekPracticeQuota).mockRejectedValue(new Error("offline"));
  show();
  await waitFor(() =>
    expect(
      screen.getByText("利用枠を確認できませんでした。開始時に再確認します。"),
    ).toBeTruthy(),
  );
  expect(screen.queryByText("本日の無料分は終了しました")).toBeNull();
});

it("planLink=whenExhausted では残りがあるあいだ料金のリンクを出さない", async () => {
  vi.mocked(peekPracticeQuota).mockResolvedValue(result);
  render(<PracticeEntryQuota menu="agari-score" planLink="whenExhausted" />);
  await screen.findByText("今日の無料分：残り 3 / 5 問");
  expect(screen.queryByRole("link", { name: "Proなら回数無制限" })).toBeNull();
});

it("planLink=whenExhausted でも使い切ったら料金のリンクを出す", async () => {
  vi.mocked(peekPracticeQuota).mockResolvedValue({
    ...result,
    remaining: 0,
    allowed: false,
  });
  render(<PracticeEntryQuota menu="agari-score" planLink="whenExhausted" />);
  await screen.findByText("本日の無料分は終了しました");
  expect(
    screen
      .getByRole("link", { name: "Proなら回数無制限" })
      .getAttribute("href"),
  ).toBe("/plan");
});
