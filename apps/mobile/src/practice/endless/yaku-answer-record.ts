import { MOBILE_YAKU_ANSWERS_API_PATH } from "@mahjong-scoring/features/yaku-weakness/mobile-api";
import { createYakuAnswerSender } from "@mahjong-scoring/features/yaku-weakness/sender";

import { callMobileApi } from "../../auth/api-client";
import { recordingUserId } from "../../auth/use-auth";

/** 役ごとの判定結果をアカウントに結び付けて送る。解答後に別の利用者に変わったら破棄する。 */
export const { recordYakuAnswer, waitForYakuAnswers } = createYakuAnswerSender(
  async (record, signal) => {
    const asUser = recordingUserId();
    if (!asUser) return;
    await callMobileApi(MOBILE_YAKU_ANSWERS_API_PATH, {
      method: "POST",
      body: record,
      asUser,
      signal,
      retryUnauthorized: false,
    });
  },
);
