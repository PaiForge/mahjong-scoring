import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { adminButtonClasses } from "@/app/admin/_lib/button-classes";
import { ADMIN_INPUT_CLASSES } from "@/app/admin/_lib/input-classes";

import { boardFilterValue, FILTERABLE_PRACTICES } from "../_lib/board-filter";
import {
  CHALLENGE_RESULT_SORTS,
  CHALLENGE_RESULT_STATUSES,
} from "../_lib/queries";

/** 絞り込みの現在値（サーバーが解釈した後。不正な値は既定に戻っている） */
export interface ChallengeResultFilterValues {
  /** `?board=` の値。空は絞り込まない */
  readonly board: string;
  readonly user: string;
  /** ペースの上限。空は上限なし */
  readonly pace: string;
  readonly status: string;
  readonly sort: string;
}

/**
 * チャレンジの記録の一覧の絞り込み
 * 記録絞り込みフォーム
 *
 * GET のフォームで条件を URL に残し、送信で確定する（選ぶたびに読み直さない —
 * ユーザーの絞り込みは全認証ユーザーを辿るため）。page は送らないので、条件を
 * 変えると先頭のページへ戻る。
 *
 * 練習とバリアントは 1 つの select にまとめる（`?board=`）。練習を選ぶと
 * バリアントの選択肢が変わる 2 段の select は、送信するまで選択肢を作り直せない
 * GET のフォームでは組めないため。
 */
export async function ChallengeResultFilters({
  current,
}: {
  readonly current: ChallengeResultFilterValues;
}) {
  const [t, tPractice] = await Promise.all([
    getTranslations("admin.challengeResults.filters"),
    getTranslations(),
  ]);

  return (
    <form
      method="get"
      action="/admin/challenge-results"
      className="admin-filter space-y-3 text-sm"
      key={JSON.stringify(current)}
    >
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="font-medium">{t("board")}</span>
          <select
            name="board"
            defaultValue={current.board}
            className={ADMIN_INPUT_CLASSES}
          >
            <option value="">{t("allBoards")}</option>
            {FILTERABLE_PRACTICES.map((practice) => {
              // 例: practice.practices.jantouFu.title
              const title = tPractice(
                `practice.practices.${practice.messageKey}.title`,
              );
              return (
                <optgroup key={practice.menuType} label={title}>
                  <option value={boardFilterValue(practice.menuType)}>
                    {t("allVariants", { practice: title })}
                  </option>
                  {practice.variants.length > 1 &&
                    practice.variants.map((variant) => (
                      <option
                        key={variant}
                        value={boardFilterValue(practice.menuType, variant)}
                      >
                        {/* 例: jantou-fu.variants.all.label */}
                        {`${title} / ${tPractice(`${practice.namespace}.variants.${variant}.label`)}`}
                      </option>
                    ))}
                </optgroup>
              );
            })}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">{t("status")}</span>
          <select
            name="status"
            defaultValue={current.status}
            className={ADMIN_INPUT_CLASSES}
          >
            {CHALLENGE_RESULT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {/* 例: admin.challengeResults.filters.statuses.live */}
                {t(`statuses.${status}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">{t("sort")}</span>
          <select
            name="sort"
            defaultValue={current.sort}
            className={ADMIN_INPUT_CLASSES}
          >
            {CHALLENGE_RESULT_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {/* 例: admin.challengeResults.filters.sorts.recent */}
                {t(`sorts.${sort}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="font-medium">{t("user")}</span>
          <input
            name="user"
            type="search"
            defaultValue={current.user}
            placeholder={t("userPlaceholder")}
            className={`w-72 max-w-full ${ADMIN_INPUT_CLASSES}`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">{t("maxPace")}</span>
          <input
            name="pace"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            defaultValue={current.pace}
            placeholder={t("maxPacePlaceholder")}
            className={`w-40 ${ADMIN_INPUT_CLASSES}`}
          />
        </label>
        <button type="submit" className={adminButtonClasses()}>
          {t("apply")}
        </button>
        <Link href="/admin/challenge-results" className={TEXT_LINK_CLASSES}>
          {t("clear")}
        </Link>
      </div>
      <p className="text-surface-500">{t("paceHint")}</p>
    </form>
  );
}
