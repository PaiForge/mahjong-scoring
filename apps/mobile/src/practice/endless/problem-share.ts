/**
 * 出している問題を共有する URL を用意する（モバイル）
 * 問題共有URL（モバイル）
 *
 * 短い URL（web の問題ページ）を発行し、得られなければ盤面を載せた URL を返す。
 * どちらを配るかは features の `resolveProblemSharePath` が決め、ここは発行 API の
 * 呼び方とサイトの接頭辞だけを持つ。未ログインなら `callMobileApi` が通信せずに
 * 返すので、すぐに盤面を載せた URL になる。
 *
 * 受け取った人はブラウザで開く（アプリは問題の URL を引き受けていない）。言語は
 * 共有した人のアプリの言語に合わせる。
 */
import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";
import { webLocalePath } from "@mahjong-scoring/features/i18n/web-locale-path";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { MOBILE_PROBLEM_PERMALINK_API_PATH } from "@mahjong-scoring/features/practice/problem-share/mobile-api";
import { resolveProblemSharePath } from "@mahjong-scoring/features/practice/problem-share/share";

import { callMobileApi } from "../../auth/api-client";
import { SITE_URL } from "../../lib/app-site-url";

/**
 * 共有する URL を決める（失敗しない）
 * 問題共有URL取得
 *
 * @param problem 出している問題
 * @param locale アプリの言語
 */
export async function resolveProblemShareUrl(
  problem: PracticeProblemArchiveRequest,
  locale: SupportedLocale,
): Promise<string> {
  const path = await resolveProblemSharePath(problem, async (signal) => {
    const result = await callMobileApi(MOBILE_PROBLEM_PERMALINK_API_PATH, {
      method: "POST",
      body: problem,
      signal,
    });
    // `instanceof Response` で見分けない。アプリの fetch は expo/fetch で、応答は
    // global の Response のインスタンスではない（成功しても常に偽になる）
    return typeof result === "string" ? undefined : result;
  });
  return `${SITE_URL}${webLocalePath(path, locale)}`;
}
