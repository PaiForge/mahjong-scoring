/**
 * 利用規約への同意の判定と記録
 * 利用規約同意
 *
 * アプリの経路で `terms_acceptances` を読み書きするのはこのファイルだけ（ほかは
 * 退会の工程の削除と開発用シードだけ）。版の決め方と、版を上げるときに要るものは
 * `terms.ts` の `CURRENT_TERMS_VERSION` の TSDoc。
 * 挿入はどれも `ON CONFLICT DO NOTHING` で、同じ会員 × 同じ版の 2 度目は
 * 最初の記録（日時と取り方）を残す。
 */

import "server-only";

import { and, eq } from "drizzle-orm";

import { db, termsAcceptances, type TransactionClient } from "@/lib/db";

import {
  CURRENT_TERMS_VERSION,
  TERMS_ACCEPTANCE_REQUIRED_ERROR,
  type TermsAcceptancePlatform,
} from "./terms";

/** 記録を書くクライアント（呼び出し側のトランザクションに載せられる） */
type Writer = TransactionClient | typeof db;

/**
 * 現行版の利用規約への同意（明示・みなしを問わない）があるか
 * 現行規約同意判定
 *
 * @param userId - 本人確認を済ませたユーザーの ID
 */
export async function hasAcceptedCurrentTerms(
  userId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ userId: termsAcceptances.userId })
    .from(termsAcceptances)
    .where(
      and(
        eq(termsAcceptances.userId, userId),
        eq(termsAcceptances.termsVersion, CURRENT_TERMS_VERSION),
      ),
    )
    .limit(1);
  return row !== undefined;
}

/**
 * 利用者が同意した版を explicit で記録する
 * 明示同意記録
 *
 * shownVersion が現行版のときだけ explicit を書く。同じ版の 2 度目は何もせず
 * "recorded"。
 *
 * @design 表示した版を照合する
 * 画面を開いてから送るまでの間に版が上がると、利用者が読んだのは古い版になる。
 * 読んでいない版への同意を記録しないため、送られた版が現行版と違えば書かずに
 * `"versionMismatch"` を返し、呼び出し側が読み直しを求める。
 *
 * @param writer - 書き込むクライアント。ユーザー名の登録と同じトランザクションに載せる
 * @param userId - 本人確認を済ませたユーザーの ID
 * @param shownVersion - 画面が表示して利用者が同意した版（要求の値なので型を信じない）
 * @param platform - 記録した場所。アプリのヘッダが無ければ null（推定で埋めない）
 */
export async function recordTermsAcceptance(
  writer: Writer,
  userId: string,
  shownVersion: unknown,
  platform: TermsAcceptancePlatform | null,
): Promise<"recorded" | "versionMismatch"> {
  if (shownVersion !== CURRENT_TERMS_VERSION) return "versionMismatch";
  await writer
    .insert(termsAcceptances)
    .values({
      userId,
      termsVersion: CURRENT_TERMS_VERSION,
      platform,
      method: "explicit",
    })
    .onConflictDoNothing();
  return "recorded";
}

/**
 * 聞かれていない会員の現行版への deemed を書く（重複は何もしない）
 * みなし同意記録
 *
 * 同意の表示を持たない版のアプリから登録した会員のように、同意を聞かれて
 * いない会員に使う。チェックしていない人を explicit にしない — 規約の
 * 「利用をもって同意とみなす」による記録として deemed で残す。
 *
 * @param writer - 書き込むクライアント。ユーザー名の登録と同じトランザクションに載せる
 * @param userId - 本人確認を済ませたユーザーの ID
 * @param platform - 記録した場所。アプリのヘッダが無ければ null（推定で埋めない）
 */
export async function recordDeemedTermsAcceptance(
  writer: Writer,
  userId: string,
  platform: TermsAcceptancePlatform | null,
): Promise<void> {
  await writer
    .insert(termsAcceptances)
    .values({
      userId,
      termsVersion: CURRENT_TERMS_VERSION,
      platform,
      method: "deemed",
    })
    .onConflictDoNothing();
}

/**
 * 現行版の行が無ければ理由を返す。あれば null
 * 規約同意の安全網
 *
 * @description
 * 他の利用者に見える文字や画像を書く経路の入口で呼び、現行版への同意
 * （明示・みなしを問わない）が無ければ書き込みを断る。版を上げたのに、
 * 聞き直す画面も deemed の投入も忘れた、を静かに通さないための安全網。
 *
 * 通す経路:
 * - プロフィールの更新（`lib/users/update-profile.ts`）
 * - アバターの保存（`lib/users/avatar.ts` / `app/api/profile/avatar/route.ts`）
 *
 * 通さない経路:
 * - アバターの削除・ランキングの表示設定・ブロック・通報・退会 — 取り下げる・
 *   身を守る操作は同意が無くても通す
 * - 成績や学習の記録・課金 — 他の利用者に見えるものを作らない
 *
 * 経路を足すときの規則:「他の利用者に見える文字か画像を作る・変える経路なら通す」。
 *
 * @design 共通の認証ガードに入れない
 * 認証ガードに入れると成績の記録や課金まで止まる。他人に見える文字と画像を
 * 書く経路は 2 つだけで、個別に足す量が小さい。
 *
 * @param userId - 本人確認を済ませたユーザーの ID
 */
export async function requireCurrentTermsAcceptance(
  userId: string,
): Promise<{ readonly error: typeof TERMS_ACCEPTANCE_REQUIRED_ERROR } | null> {
  if (await hasAcceptedCurrentTerms(userId)) return null;
  return { error: TERMS_ACCEPTANCE_REQUIRED_ERROR };
}
