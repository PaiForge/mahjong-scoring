import { expect, it, vi } from "vitest";
import { createYakuAnswerSender } from "./sender";

it("消去は開始済みの送信を待ち、応答が失われても再送しない", async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error("offline"));
  let finish!: () => void;
  send.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  const sender = createYakuAnswerSender(send);
  const record = { correct: ["Pinfu"], missed: [], wrong: [] } as const;
  sender.recordYakuAnswer(record);
  sender.recordYakuAnswer(record);
  expect(send).toHaveBeenCalledTimes(2);
  const clear = vi.fn();
  const done = sender.waitForYakuAnswers().then(clear);
  await Promise.resolve();
  expect(clear).not.toHaveBeenCalled();
  finish();
  await done;
  expect(clear).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledTimes(2);
});
