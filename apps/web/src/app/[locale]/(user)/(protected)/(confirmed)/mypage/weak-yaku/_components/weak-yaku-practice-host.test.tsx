// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

import { WeakYakuPracticeHost } from "./weak-yaku-practice-host";

const { refresh, waitForYakuAnswers, host } = vi.hoisted(() => ({
  refresh: vi.fn(),
  waitForYakuAnswers: vi.fn(),
  host: { onReturn: undefined as (() => void) | undefined },
}));
vi.mock("next/navigation", () => {
  const router = { refresh };
  return { useRouter: () => router };
});
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/_lib/yaku-answer-record",
  () => ({ waitForYakuAnswers }),
);
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet",
  () => ({
    YakuPracticeHost: (props: {
      children: ReactNode;
      onReturn?: () => void;
    }) => {
      host.onReturn = props.onReturn;
      return props.children;
    },
  }),
);

it("練習から戻ったら、送信中の記録を待ってから集計を読み直す", async () => {
  let sent = () => {};
  waitForYakuAnswers.mockReturnValue(
    new Promise<void>((resolve) => {
      sent = resolve;
    }),
  );
  render(<WeakYakuPracticeHost>本文</WeakYakuPracticeHost>);
  host.onReturn?.();
  await act(async () => {});
  expect(refresh).not.toHaveBeenCalled();
  await act(async () => sent());
  expect(refresh).toHaveBeenCalledTimes(1);
});
