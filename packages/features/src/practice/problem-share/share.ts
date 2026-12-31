/**
 * 出している問題 1 問を共有する URL
 * 問題共有
 *
 * 和了形・聴牌形の点数計算の答え合わせに置く「共有」が使う。web とアプリで
 * 同じ URL を配るため、URL の決め方をここに集める（見せ方は別々。web は共有の
 * シートを自分で描き、アプリは OS の共有シートを開く）。
 *
 * @design 短い URL を得られなければ、盤面を載せた長い URL を配る
 * 短い URL の発行はログイン済みの利用者だけに許している（匿名の書き込み口を
 * 作らないため。`apps/web/src/lib/practice-problems/permalink.ts`）。未ログインには
 * 共有を見せない・ログインを求める案は採らない — 盤面をクエリに載せる URL
 * （{@link relatedPracticeHref}）が通信なしで作れ、同じ問題を開ける。上限・圏外・
 * 時間切れで発行できなかったときも同じ URL に落とし、共有そのものは失敗させない。
 *
 * @design 共有の文面・URL に答えを入れない
 * 受け取った人が解くためのものなので、点数・役・符・待ちに触れない。自分の回答の
 * 正誤も載せない。
 *
 * このモジュールは純粋（React に触れない）。
 */
import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";

import { problemHref } from "../problem-permalink";
import { relatedPracticeHref } from "../related-practice";

import { parseProblemPermalinkResponse } from "./mobile-api";

/** 発行を待つ上限。押してから共有の画面が出るまでの待ちなので短く切る */
export const PROBLEM_PERMALINK_TIMEOUT_MS = 5000;

/**
 * 問題を共有するロケール非依存のパスを決める（失敗しない）
 * 問題共有パス
 *
 * 短い URL を発行し、得られなければ盤面を載せた長い URL を返す。
 *
 * @param problem - 出している問題
 * @param issue - 発行 API を呼ぶ関数（web は cookie、アプリは Bearer）。応答を
 *   得られなければ undefined を返すか投げる。時間切れで `signal` を中断する
 */
export async function resolveProblemSharePath(
  problem: PracticeProblemArchiveRequest,
  issue: (signal: AbortSignal) => Promise<Response | undefined>,
): Promise<string> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // signal だけに頼らない。アプリの呼び出しは送信の前に認証の読み出しを待つので、
  // そこで止まると中断が効かない
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(undefined);
    }, PROBLEM_PERMALINK_TIMEOUT_MS);
  });
  const issued = async () => {
    const response = await issue(controller.signal);
    if (!response?.ok) return undefined;
    return parseProblemPermalinkResponse(await response.json())?.id;
  };
  try {
    const publicId = await Promise.race([issued(), timeout]);
    if (publicId !== undefined) return problemHref(publicId);
  } catch {
    // 通信の失敗・JSON でない応答。下の長い URL に落とす
  } finally {
    clearTimeout(timer);
  }
  return relatedPracticeHref(problem);
}

/**
 * web の共有のシートに名指しで並べるサービス（並び順）
 * 共有先サービス
 *
 * 国内の利用が多い X と LINE を先に置く。ほかのアプリはブラウザの共有
 * （`navigator.share`）に任せ、ここを増やさない。
 */
export const SHARE_SERVICES = ["x", "line", "facebook"] as const;

/** 共有先のサービス */
export type ShareService = (typeof SHARE_SERVICES)[number];

/**
 * サービスの投稿画面を開く URL
 * 共有先URL
 *
 * 文面を渡せるのは X だけ（LINE・Facebook の共有は URL だけを受け取り、ページの
 * OGP を見せる）。
 *
 * @param service - 共有先
 * @param content.url - 共有する URL（絶対 URL）
 * @param content.text - 投稿欄に入れておく文
 */
export function shareServiceUrl(
  service: ShareService,
  { url, text }: { readonly url: string; readonly text: string },
): string {
  switch (service) {
    case "x":
      return `https://x.com/intent/post?${new URLSearchParams({ text, url })}`;
    case "line":
      return `https://social-plugins.line.me/lineit/share?${new URLSearchParams({ url })}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: url })}`;
  }
}
