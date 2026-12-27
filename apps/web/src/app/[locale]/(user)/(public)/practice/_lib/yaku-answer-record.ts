import { YAKU_ANSWERS_API_PATH } from "@mahjong-scoring/features/yaku-weakness/mobile-api";
import { createYakuAnswerSender } from "@mahjong-scoring/features/yaku-weakness/sender";

/** 解答時の Cookie で送る。匿名の場合はサーバーが保存せず 204 を返す。 */
export const { recordYakuAnswer, waitForYakuAnswers } = createYakuAnswerSender(
  (record, signal) =>
    fetch(YAKU_ANSWERS_API_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(record),
      signal,
    }),
);
