/**
 * メールアドレスとパスワードでの登録（web の登録とアプリ向けの登録 API が共有する）
 * メール登録
 *
 * @description
 * 登録のたびに、同じアドレスの確認されないまま残った登録（捨ててよいもの。
 * {@link findDiscardableRegistrations}）を物理削除してから、認証サーバーの
 * `signUp` を呼ぶ。確認された後のアカウントのパスワードとメタデータは、
 * いちばん新しい登録のものになる。`auth.signUp` を呼んでよいのはこの関数だけ
 * （ESLint が他の場所を弾く）。
 *
 * @design 作り直す理由
 *
 * 認証サーバーは、未確認のアドレスへのもう一度の `signUp` に、同じユーザーの
 * まま確認メールだけを送り直して答え、パスワードとメタデータは **1 回目のもの**
 * を残す（2026-12 にローカルの GoTrue v2.195.0 で観測）。他人が先にパスワード X
 * で登録したアドレスに本人がパスワード Y で登録して確認すると、確認後に通るのは
 * X で、他人が本人のアカウントに入れる。打ち間違えたパスワードを直そうと登録
 * し直した人も、直す前のパスワードのアカウントを確認することになる。
 *
 * 採らなかった案: 未確認のユーザーのパスワードを Admin API で書き換える。
 * 認証サーバーは書き換えのときに確認のトークンを消し（届いたメールが使えなく
 * なる）、メタデータは別に書き換える必要が残る。
 *
 * 消しても失うものが無いのは、メールの確認を必須にしているので未確認の登録は
 * ログインできず、データを持ちえないため。物理削除にするのは、続く `signUp` が
 * 新しい id・新しいパスワード・新しいメタデータのユーザーを作り、古い確認の
 * リンク・コードも一緒に無効になるようにするため。登録ごとに id が変わるので、
 * web は確認したブラウザが登録したブラウザかを id で照合できる
 * （`sign-up-registration.ts`）。
 *
 * 作り直すと、認証サーバーの「同じユーザーへの確認メールは 60 秒に 1 回」の
 * 制限が毎回新しいユーザーに掛かって効かなくなる。代わりにアドレス単位の
 * 回数の上限（`IP_RATE_LIMITS.signUpPerAddress`）を持つ。
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { z } from "zod";

import { classifyAuthFailure } from "@/lib/auth-service-failure";
import { db, type TransactionClient } from "@/lib/db";
import { lockByKey } from "@/lib/db/advisory-lock";
import { logExternalError } from "@/lib/log-error";
import {
  enforceEmailRateLimit,
  type RateLimitErrorCode,
} from "@/lib/rate-limit-ip";
import { createAdminClient } from "@/lib/supabase/admin";

import {
  SIGN_UP_CLIENT_METADATA_KEY,
  type SignUpClient,
} from "./sign-up-client";

/**
 * 登録の失敗理由
 *
 * `serviceUnavailable` は認証サーバーが答えられなかった失敗
 * （`classifyAuthFailure`）。入力の誤りとは言わない（記録はここで残す）。
 */
export type EmailSignUpError =
  RateLimitErrorCode | "password:weak" | "signUpFailed" | "serviceUnavailable";

/**
 * 登録の結果
 *
 * `userId` は認証サーバーが返したユーザーの id。登録済み（確認済み）の
 * アドレスでは、認証サーバーの設定により失敗か、存在しない id が返る
 * （どちらでも確認は続かない）。
 */
export type EmailSignUpResult =
  | { readonly ok: true; readonly userId: string | undefined }
  | { readonly ok: false; readonly error: EmailSignUpError };

/** アドレス単位の直列化に使う advisory lock の名前空間。変えない（`lockByKey`） */
const SIGN_UP_LOCK_NAMESPACE = "email-sign-up";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const discardableRowsSchema = z.array(z.object({ id: z.string() }));

/**
 * 新しい登録の前に物理削除してよい、そのアドレスのユーザーの id
 * 破棄可能な登録の検索
 *
 * 条件はどれも、残すべきものを外すためにある:
 *
 * - `email_confirmed_at is null` / `last_sign_in_at is null` — 確認済み・
 *   一度でもログインしたアカウントは本物のアカウントで、残った登録ではない
 * - `banned_until is null` — BAN した登録を消すと、次の登録で BAN が外れる
 * - `deleted_at is null` — 論理削除（退会）の行は退会の処理のもの
 * - `invited_at is null` — 招待のユーザーは運営者が作ったもの
 * - SSO・匿名でない — どちらもメールの登録から来たものではない
 * - `email` 以外の identity を持たない — 外部のログインはプロバイダが確かめて
 *   いないアドレスを渡すことがあり、そのプロバイダでログインしている人に未確認の
 *   メールが残る
 * - プロフィールの行が無い — ユーザー名の設定まで進んだものはデータを持つ
 *
 * 行のロックは取らずに読む。認証サーバーは自分の接続でこれらの行を書くので、
 * ここで `for update` すると認証サーバー自身の削除と登録を止める。同じアドレスの
 * 同時の登録は、呼び出し側の advisory lock で直列にする。
 *
 * 条件ごとの確かめは実 DB の統合テスト（`email-sign-up.integration.test.ts`）が
 * 持つので、そのために export している。登録の外から呼ばない。
 */
export async function findDiscardableRegistrations(
  tx: TransactionClient,
  email: string,
): Promise<string[]> {
  const rows = await tx.execute(sql`
    select u.id::text as id
    from auth.users u
    where lower(u.email) = ${normalizeEmail(email)}
      and u.email_confirmed_at is null
      and u.last_sign_in_at is null
      and u.banned_until is null
      and u.deleted_at is null
      and u.invited_at is null
      and u.is_sso_user is not true
      and u.is_anonymous is not true
      and not exists (
        select 1 from auth.identities i
        where i.user_id = u.id and i.provider <> 'email'
      )
      and not exists (
        select 1 from public.profiles p
        where p.id = u.id
      )
  `);
  return discardableRowsSchema.parse(Array.from(rows)).map((row) => row.id);
}

/**
 * 登録を 1 件ずつ物理削除する。1 件でも消せなければ false
 * 登録の破棄
 *
 * 消せないまま進むと前の登録のパスワードが残るので、呼び出し側は登録を
 * 失敗にする。
 */
async function discardRegistrations(ids: readonly string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  const admin = createAdminClient();
  for (const id of ids) {
    try {
      // 第 2 引数を渡さない = 物理削除。次の `signUp` が新しいユーザーを作る
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) {
        logExternalError(
          "email-sign-up",
          "failed to delete an unconfirmed registration",
          error,
        );
        return false;
      }
    } catch (error) {
      logExternalError(
        "email-sign-up",
        "failed to delete an unconfirmed registration",
        error,
      );
      return false;
    }
  }
  return true;
}

/**
 * メールアドレスとパスワードで登録する。同じアドレスの未確認の登録は作り直す
 * （理由はモジュールの TSDoc）
 * メール登録
 *
 * 順序に意味がある:
 *
 * 1. アドレス単位の枠（`signUpPerAddress`）を、アドレスについて何かを読む前に
 *    数える。`rateLimited` を返すかどうかが、登録済みかどうかに依らない
 * 2. アドレスをキーにトランザクション単位の advisory lock を取り、3〜4 をその
 *    中で行う。無いと、同時の 2 つの登録が両方とも古いユーザーを消し、後の
 *    `signUp` が先の登録の作ったばかりのユーザーに当たって「1 回目のパスワードが
 *    残る」が再び起き、返る id も自分の登録のものに見える。ロックはコミットで
 *    外れる。認証サーバーが同じ行を自分の接続で書くので、他は何もロックしない
 * 3. 捨ててよい登録を削除する。削除に失敗したら `signUpFailed`
 * 4. 呼び出し側のクライアントで `signUp` を呼ぶ
 *
 * パスワードの規則の検査と IP の枠は呼び出し側（Server Action・アプリ向け API）が
 * 先に掛ける。
 *
 * @param supabase - `signUp` を呼ぶクライアント。web はブラウザの cookie を持つ
 *   サーバーのクライアント、アプリ向け API はセッションを持たないクライアント
 * @param input.client - 登録元（{@link SignUpClient}）。web は渡さない
 */
export async function registerEmailAccount(
  supabase: Pick<SupabaseClient, "auth">,
  input: {
    readonly email: string;
    readonly password: string;
    readonly emailRedirectTo: string;
    readonly client?: SignUpClient;
  },
): Promise<EmailSignUpResult> {
  const { email, password, emailRedirectTo, client } = input;

  const limited = enforceEmailRateLimit(email, "signUpPerAddress");
  if (limited) return { ok: false, error: limited.error };

  return db.transaction(async (tx): Promise<EmailSignUpResult> => {
    await lockByKey(tx, SIGN_UP_LOCK_NAMESPACE, normalizeEmail(email));

    const discardable = await findDiscardableRegistrations(tx, email);
    if (!(await discardRegistrations(discardable))) {
      return { ok: false, error: "signUpFailed" };
    }

    // `auth.signUp` を呼んでよい唯一の場所（ESLint の `no-restricted-syntax`）
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        ...(client ? { data: { [SIGN_UP_CLIENT_METADATA_KEY]: client } } : {}),
      },
    });
    if (error) {
      if (error.code === "weak_password")
        return { ok: false, error: "password:weak" };
      switch (classifyAuthFailure(error)) {
        case "rateLimited":
          return { ok: false, error: "rateLimited" };
        case "serviceUnavailable":
          logExternalError(
            "email-sign-up",
            "the auth server could not answer",
            error,
          );
          return { ok: false, error: "serviceUnavailable" };
        case "rejected":
          return { ok: false, error: "signUpFailed" };
      }
    }
    return { ok: true, userId: data.user?.id };
  });
}
