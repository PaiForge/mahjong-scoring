import type { PlanBenefit } from "@mahjong-scoring/features/billing/plans";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

import { callApi } from "@/lib/api-client";

/**
 * ヘッダーのアカウント表示に必要なプロフィール情報。
 * ビューアプロフィール
 */
export interface ViewerProfile {
  readonly avatarUrl: string | null;
  /** 表示名（未設定ならユーザー名）。アバター画像の alt に使う */
  readonly name: string;
  /**
   * 有料プランで現在持っている特典（`PlanBenefit` の値）。
   *
   * 静的ページ（練習の設定画面・盤面）が「Pro の機能を出すか」を決めるのに
   * 使う。サーバーで判定した結果をここに載せることで、クライアントは
   * 特典ごとの API を持たずに済む。無料ユーザーは空配列。
   */
  readonly benefits: readonly PlanBenefit[];
  /**
   * 未読の件数。ヘッダーのベル（`NotificationBell`）が使う。通知ページの 2 つの
   * タブの合計（あなた宛ての通知 + 画面の言語の一覧に並ぶお知らせ）。
   *
   * プロフィールと同じ応答に載せるのは、ベルを置くためだけの往復を増やさない
   * ため。既読にしたときはベルが `refreshProfile()` でこの応答を取り直す。
   */
  readonly unreadNotificationCount: number;
}

/** `/api/profile/me` のレスポンス本文 */
export interface ViewerProfileResponse {
  readonly profile: ViewerProfile | null;
}

/**
 * 閲覧中のユーザーのプロフィール表示情報を取得する。
 * 未ログイン・プロフィール未作成（仮登録）・取得失敗はいずれも undefined。
 *
 * アバター URL はクライアントの Supabase セッションに載らないため、サーバーの
 * `profiles` を引く必要がある。ルートレイアウトで cookie を読むとその配下すべてが
 * 動的レンダリングになり静的化が効かなくなるため、サーバーコンポーネントから
 * props で渡す形は採らない。Server Action ではなく Route Handler を叩くのは、
 * Server Action の応答が現在のページの再レンダリング（RSC ペイロード）を伴い、
 * 単なる読み取りには重いため。
 *
 * 取得失敗を undefined に倒すことで、アバターの代わりに既定のユーザーアイコンが
 * 出るだけになり、認証状態の表示自体は壊れない。
 *
 * ビューアプロフィール取得
 *
 * @param locale - ページの言語。お知らせの未読の数え方だけが変わる（英語のページでは
 *   英語で公開したお知らせだけを数える）。未読を使わない呼び出し元は省略してよい
 */
export async function fetchViewerProfile(
  locale: SupportedLocale = DEFAULT_LOCALE,
): Promise<ViewerProfile | undefined> {
  const result = await callApi<ViewerProfileResponse>(
    `/api/profile/me?locale=${locale}`,
  );
  if (!result.ok) return undefined;
  return result.data.profile ?? undefined;
}
