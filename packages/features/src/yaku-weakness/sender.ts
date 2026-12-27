import type { YakuAnswerRecord } from "./record";

/**
 * 解答時の認証情報で直ちに送信する。別の利用者に持ち越さず、応答が失われても
 * 二重計上しないよう再送しない。消去のときだけ既に開始した送信を待つ。
 */
export function createYakuAnswerSender(
  send: (record: YakuAnswerRecord, signal: AbortSignal) => Promise<unknown>,
) {
  const pending = new Set<Promise<void>>();
  async function deliver(record: YakuAnswerRecord) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve();
        }, 5000);
      });
      await Promise.race([send(record, controller.signal), timeout]);
    } catch {
      // 通信失敗は練習に影響させず、この解答だけを諦める。
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    recordYakuAnswer(record: YakuAnswerRecord) {
      if (pending.size >= 8) return;
      const request = deliver(record);
      pending.add(request);
      void request.then(() => pending.delete(request));
    },
    async waitForYakuAnswers() {
      await Promise.all(pending);
    },
  };
}
