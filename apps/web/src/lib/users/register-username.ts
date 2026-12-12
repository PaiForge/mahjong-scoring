import "server-only";

import type { ActionResult } from "@/lib/action-types";
import { profiles } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/extract-pg-error-code";
import { profileExistsByUserId } from "@/lib/db/queries";
import {
  CURRENT_TERMS_VERSION,
  type TermsAcceptancePlatform,
} from "@/lib/legal/terms";
import {
  recordDeemedTermsAcceptance,
  recordTermsAcceptance,
} from "@/lib/legal/terms-acceptance";
import { validateUsername } from "@mahjong-scoring/features/account/username";
import type { UsernameValidationError } from "@mahjong-scoring/features/account/username";
import { validateDisplayName } from "@mahjong-scoring/features/profile/validation";

import { writeAsAccount } from "./account-write-lock";

/**
 * ユーザー名登録そのものの失敗理由（認証・回数制限は呼び出し側）
 *
 * `unauthorized` は入口の確認を通った後に退会が受け付けられたとき
 * （退会を受け付けたユーザーは未認証として扱う）。
 * `terms_not_accepted`（同意の版が送られていない）と `terms_version_mismatch`
 * （送られた版が現行版と違う）は {@link TermsAgreementInput.withoutAcceptance} が
 * `"refuse"` のときだけ返る。
 */
export type UsernameRegistrationError =
  | UsernameValidationError
  | "unauthorized"
  | "username_required"
  | "username_already_set"
  | "username_taken"
  | "display_name_too_long"
  | "display_name_prohibited"
  | "terms_not_accepted"
  | "terms_version_mismatch";

/**
 * ユーザー名の登録に添える、利用規約への同意の申告
 * 規約同意の申告
 */
export interface TermsAgreementInput {
  /** クライアントが表示した版。同意の表示を持たないクライアントは undefined */
  readonly shownVersion: string | undefined;
  /** 同意を記録した場所。アプリのヘッダが無ければ null（推定で埋めない） */
  readonly platform: TermsAcceptancePlatform | null;
  /** 現行版への同意が付いていない登録の扱い。web は refuse、アプリ向け API は deem */
  readonly withoutAcceptance: "refuse" | "deem";
}

/** プロフィールと同じトランザクションで書く同意の記録の取り方 */
type TermsRecordPlan = "explicit" | "deemed";

/**
 * 申告から、書く同意の取り方か断る理由を決める（DB に触らない）
 *
 * 表示した版が現行版と一致したときだけ explicit。一致しなければ、refuse は
 * 版が無ければ `terms_not_accepted`・違えば `terms_version_mismatch` で断り、
 * deem は deemed を書く。
 */
function planTermsRecord(
  terms: TermsAgreementInput,
):
  | { readonly plan: TermsRecordPlan }
  | { readonly error: "terms_not_accepted" | "terms_version_mismatch" } {
  if (terms.shownVersion === CURRENT_TERMS_VERSION) return { plan: "explicit" };
  if (terms.withoutAcceptance === "deem") return { plan: "deemed" };
  return {
    error:
      terms.shownVersion === undefined
        ? "terms_not_accepted"
        : "terms_version_mismatch",
  };
}

/**
 * ユーザー名を決めてプロフィールを作る（本登録）
 * ユーザー名登録
 *
 * web の Server Action とアプリ向け API の両方から呼ぶ。認証と回数制限は
 * 呼び出し側が済ませ、検証済みのユーザー ID だけを渡すこと。プロフィールを
 * 作るときは、必ず現行版の利用規約への同意の行（explicit か deemed）を
 * 同じトランザクションで書く。
 *
 * @design 同意を取るのは登録の 1 か所
 * 同意はユーザー名の設定（プロフィールを作る段階）で取り、1 段階目の登録画面
 * （メール・Google・Apple を選ぶ画面）では取らない。メール・Google・Apple の
 * どの経路もここを通る唯一の場所で、プロフィール（他人に見える名前）ができる
 * 瞬間でもある。1 段階目に置くと、Google / Apple のボタンは押した時点で認証へ
 * 飛ぶのでチェックを強制できず、経路ごとに実装が分かれる。
 *
 * @design 表示した版を送り返させ、現行版と一致したときだけ explicit を書く
 * サーバーの現行版をそのまま書くと、画面を表示してから送るまでの間に新しい版が
 * 出たとき、利用者が見ていない文面への同意を記録してしまう。web
 * （`withoutAcceptance: "refuse"`）は食い違えば何も書かずに
 * `terms_version_mismatch` で断り、読み込み直させる。
 *
 * @design アプリ向け API は同意の無い登録を断らずに deemed を記録する
 * ストアに出ている版のアプリ（1.2.2 以前）は同意の表示を持たず、強制更新も
 * できない。断ると古い版で登録できなくなる。規約は利用をもって同意とみなすと
 * 定め、アプリは規約へリンクしているので、`withoutAcceptance: "deem"` では
 * 版が無い・違うときもプロフィールを作り、deemed を残す（チェックしていない人を
 * explicit にはしない）。
 *
 * @param userId - 認証済みユーザーの ID
 * @param username - 希望するユーザー名（前後の空白は除いて扱う）
 * @param displayName - 表示名。未指定・空なら username を流用する
 * @param terms - 利用規約への同意の申告と、同意が付いていないときの扱い
 */
export async function registerUsernameForUser(
  userId: string,
  username: string,
  displayName: string | undefined,
  terms: TermsAgreementInput,
): Promise<ActionResult<UsernameRegistrationError>> {
  const trimmedUsername = username.trim();
  if (!trimmedUsername) {
    return { error: "username_required" };
  }

  const trimmedDisplayName = displayName?.trim() || trimmedUsername;

  const validationError = validateUsername(trimmedUsername);
  if (validationError) {
    return { error: validationError };
  }

  // 入力欄の maxLength はフォーム経由の入力しか止められない。表示名は
  // プロフィール編集と同じ行を書くので、上限と語句も編集側と同じ規則で弾く。
  const displayNameError = validateDisplayName(trimmedDisplayName);
  if (displayNameError === "displayNameTooLong") {
    return { error: "display_name_too_long" };
  }
  if (displayNameError === "displayNameProhibited") {
    return { error: "display_name_prohibited" };
  }

  // 同意の判定は DB に触る前に済ませる（断るときは何も読まず何も書かない）
  const termsPlan = planTermsRecord(terms);
  if ("error" in termsPlan) {
    return { error: termsPlan.error };
  }

  // 二重作成を防ぐ（プロフィールが既にあるなら登録済み）
  if (await profileExistsByUserId(userId)) {
    return { error: "username_already_set" };
  }

  // username の UNIQUE 制約が競合を最終的に弾く。退会を受け付けた後には
  // 作らない（プロフィールの無いユーザーの退会も、ロックで直列になる）。
  // 同意の行はプロフィールと同じトランザクションで書く: ユーザー名の競合で
  // 失敗したとき、プロフィールの無い人に同意の行だけを残さないため。退会の
  // 受付ともロックで直列になる（受付の後に同意の行が書かれることも無い）。
  try {
    const { written } = await writeAsAccount(userId, async (tx) => {
      await tx.insert(profiles).values({
        id: userId,
        username: trimmedUsername,
        displayName: trimmedDisplayName,
      });
      if (termsPlan.plan === "explicit") {
        // 版は planTermsRecord で現行版と照合済みなので versionMismatch は
        // 返らない。返ったら同意の無いプロフィールを残さないよう巻き戻す
        const recorded = await recordTermsAcceptance(
          tx,
          userId,
          terms.shownVersion,
          terms.platform,
        );
        if (recorded === "versionMismatch") {
          throw new Error("terms version changed while registering username");
        }
      } else {
        await recordDeemedTermsAcceptance(tx, userId, terms.platform);
      }
    });
    if (!written) return { error: "unauthorized" };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { error: "username_taken" };
    }
    throw e;
  }

  return { success: true };
}
