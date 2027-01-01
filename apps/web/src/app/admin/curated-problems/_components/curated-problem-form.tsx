"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

import {
  ARCHIVE_KINDS,
  HaiKind,
  TABLE_FORMATS,
  parseProblemDraft,
  type ArchiveKind,
  type ProblemDraft,
  type TableFormat,
} from "@mahjong-scoring/core";

import { CURATED_PROBLEM_NOTE_MAX_LENGTH } from "@/lib/curated-problems/note";

import { useAdminAction } from "../../_hooks/use-admin-action";
import { adminButtonClasses } from "../../_lib/button-classes";
import { ADMIN_INPUT_CLASSES } from "../../_lib/input-classes";
import { createCuratedProblem } from "../_actions/create-curated-problem";
import { PROBLEM_DRAFT_TEXT_MAX_LENGTH } from "../_lib/input";
import { ProblemPreview } from "./problem-preview";

const LIST_PATH = "/admin/curated-problems";

const inputClass = `w-full ${ADMIN_INPUT_CLASSES}`;
const tileInputClass = `${inputClass} font-mono`;
const labelClass = "mb-1 block text-sm font-medium text-surface-700";
const hintClass = "mt-1 text-xs text-surface-500";

/** 風の選択肢（牌種 ID。辞書キー `admin.curatedProblems.form.kaze.<ID>` と同じ） */
const KAZE_OPTIONS = [
  HaiKind.Ton,
  HaiKind.Nan,
  HaiKind.Sha,
  HaiKind.Pei,
] as const;

/** 抜いた北の枚数の選択肢 */
const NUKI_PEI_COUNTS = [0, 1, 2, 3, 4] as const;

/** 最初の下書き（四麻の和了形・子のツモ・東場の南家・リーチなし） */
const INITIAL_DRAFT: ProblemDraft = {
  kind: "agari-score",
  tableFormat: "yonma",
  hand: "",
  agariHai: "",
  isTsumo: true,
  jikaze: HaiKind.Nan,
  bakaze: HaiKind.Ton,
  doraMarkers: "",
  isRiichi: false,
  uraDoraMarkers: "",
  nukiPeiCount: 0,
};

function isArchiveKind(value: string): value is ArchiveKind {
  return ARCHIVE_KINDS.some((kind) => kind === value);
}

function isTableFormat(value: string): value is TableFormat {
  return TABLE_FORMATS.some((format) => format === value);
}

/**
 * 問題の作成フォーム（入力 + プレビュー）
 * 問題作成フォーム
 *
 * @description
 * 牌は Extended MPSZ の文字列で、風・ツモ / ロン・リーチは選択肢で入力する。入力のたびに
 * 保存の入口と同じ検証（core の `parseProblemDraft`）を通し、通れば盤面と正解を、
 * 通らなければ理由を右（狭い画面では下）に出す。保存できるのは検証を通った下書きだけ。
 *
 * @design 検証と正解の計算はブラウザで行う
 * core と features は純粋で、ブラウザでも動く。入力のたびにサーバーへ往復しないので、
 * 牌を 1 枚直すごとに正解がどう変わるかをその場で見られる。保存の Server Action は
 * クライアントの検証を信頼せず、同じ検証をもう一度通す。
 *
 * @design 種別や形式を切り替えても、使わなくなった欄の値を消さない
 * 聴牌形では和了牌とツモ / ロン、四麻では抜いた北、リーチなしでは裏ドラ表示牌を
 * 読まない（`parseProblemDraft`）。切り替えて戻したときに入力が残っているほうが、
 * 同じ牌姿で和了形と聴牌形を比べやすい。
 *
 * @flow
 * 入力 → プレビューで盤面と正解を確かめる → 保存 → 一覧へ戻る。同じ盤面が作成済みなら、
 * 保存せずにその旨を出して一覧へ戻る。
 */
export function CuratedProblemForm() {
  const router = useRouter();
  const t = useTranslations("admin.curatedProblems");
  const tKinds = useTranslations("admin.practiceProblemStats.kinds");
  const { isPending, run } = useAdminAction("admin.curatedProblems");

  const [draft, setDraft] = useState<ProblemDraft>(INITIAL_DRAFT);
  const [note, setNote] = useState("");
  const update = (fields: Partial<ProblemDraft>) =>
    setDraft((current) => ({ ...current, ...fields }));

  const isAgari = draft.kind === "agari-score";
  const isSanma = draft.tableFormat === "sanma";
  const parsed = useMemo(() => parseProblemDraft(draft), [draft]);
  const isBlank = draft.hand.trim() === "";

  const handleSubmit = () => {
    // 成功の型を明示する（省くと、失敗との union のまま onSuccess に渡る）
    run<{ readonly created: boolean }>(
      () => createCuratedProblem({ draft, note }),
      (result) => {
        if (result.created) {
          toast.success(t("createdToast"));
        } else {
          toast(t("alreadyCreatedToast"));
        }
        router.push(LIST_PATH);
      },
    );
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="admin-panel space-y-5 p-5 sm:p-7">
        <p className="text-sm text-surface-600">{t("form.limits")}</p>

        <div className="flex flex-wrap gap-4">
          <div className="min-w-0 flex-1">
            <label htmlFor="curated-kind" className={labelClass}>
              {t("form.kind")}
            </label>
            <select
              id="curated-kind"
              value={draft.kind}
              onChange={(e) => {
                if (isArchiveKind(e.target.value)) {
                  update({ kind: e.target.value });
                }
              }}
              className={inputClass}
            >
              {ARCHIVE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {/* 例: admin.practiceProblemStats.kinds.agari-score */}
                  {tKinds(kind)}
                </option>
              ))}
            </select>
          </div>
          <div className="w-32">
            <label htmlFor="curated-table-format" className={labelClass}>
              {t("form.tableFormat")}
            </label>
            <select
              id="curated-table-format"
              value={draft.tableFormat}
              onChange={(e) => {
                if (isTableFormat(e.target.value)) {
                  update({ tableFormat: e.target.value });
                }
              }}
              className={inputClass}
            >
              {TABLE_FORMATS.map((format) => (
                <option key={format} value={format}>
                  {/* 例: admin.curatedProblems.tableFormats.sanma */}
                  {t(`tableFormats.${format}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="curated-hand" className={labelClass}>
            {isAgari ? t("form.hand") : t("form.handTenpai")}
          </label>
          <input
            id="curated-hand"
            type="text"
            value={draft.hand}
            onChange={(e) => update({ hand: e.target.value })}
            placeholder={t("form.handPlaceholder")}
            maxLength={PROBLEM_DRAFT_TEXT_MAX_LENGTH}
            autoComplete="off"
            spellCheck={false}
            aria-describedby="curated-hand-hint"
            className={tileInputClass}
          />
          <p id="curated-hand-hint" className={hintClass}>
            {t("form.handHint")}
          </p>
        </div>

        {isAgari && (
          <div className="flex flex-wrap gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="curated-agari-hai" className={labelClass}>
                {t("form.agariHai")}
              </label>
              <input
                id="curated-agari-hai"
                type="text"
                value={draft.agariHai}
                onChange={(e) => update({ agariHai: e.target.value })}
                placeholder={t("form.agariHaiPlaceholder")}
                maxLength={PROBLEM_DRAFT_TEXT_MAX_LENGTH}
                autoComplete="off"
                spellCheck={false}
                className={tileInputClass}
              />
            </div>
            <div className="w-32">
              <label htmlFor="curated-win-type" className={labelClass}>
                {t("form.winType")}
              </label>
              <select
                id="curated-win-type"
                value={draft.isTsumo ? "tsumo" : "ron"}
                onChange={(e) =>
                  update({ isTsumo: e.target.value === "tsumo" })
                }
                className={inputClass}
              >
                <option value="tsumo">{t("form.tsumo")}</option>
                <option value="ron">{t("form.ron")}</option>
              </select>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-4">
          <div className="w-32">
            <label htmlFor="curated-bakaze" className={labelClass}>
              {t("form.bakaze")}
            </label>
            <select
              id="curated-bakaze"
              value={draft.bakaze}
              onChange={(e) => update({ bakaze: Number(e.target.value) })}
              className={inputClass}
            >
              {KAZE_OPTIONS.map((kaze) => (
                <option key={kaze} value={kaze}>
                  {/* 例: admin.curatedProblems.form.kaze.27 */}
                  {t(`form.kaze.${kaze}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="w-32">
            <label htmlFor="curated-jikaze" className={labelClass}>
              {t("form.jikaze")}
            </label>
            <select
              id="curated-jikaze"
              value={draft.jikaze}
              onChange={(e) => update({ jikaze: Number(e.target.value) })}
              className={inputClass}
            >
              {KAZE_OPTIONS.map((kaze) => (
                <option key={kaze} value={kaze}>
                  {/* 例: admin.curatedProblems.form.kaze.28 */}
                  {t(`form.kaze.${kaze}`)}
                </option>
              ))}
            </select>
          </div>
          {isSanma && (
            <div className="w-32">
              <label htmlFor="curated-nuki-pei" className={labelClass}>
                {t("form.nukiPeiCount")}
              </label>
              <select
                id="curated-nuki-pei"
                value={draft.nukiPeiCount}
                onChange={(e) =>
                  update({ nukiPeiCount: Number(e.target.value) })
                }
                className={inputClass}
              >
                {NUKI_PEI_COUNTS.map((count) => (
                  <option key={count} value={count}>
                    {t("form.nukiPeiCountValue", { count })}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="curated-dora" className={labelClass}>
            {t("form.doraMarkers")}
          </label>
          <input
            id="curated-dora"
            type="text"
            value={draft.doraMarkers}
            onChange={(e) => update({ doraMarkers: e.target.value })}
            placeholder={t("form.doraMarkersPlaceholder")}
            maxLength={PROBLEM_DRAFT_TEXT_MAX_LENGTH}
            autoComplete="off"
            spellCheck={false}
            aria-describedby="curated-dora-hint"
            className={tileInputClass}
          />
          <p id="curated-dora-hint" className={hintClass}>
            {t("form.markersHint")}
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm text-surface-700">
          <input
            type="checkbox"
            checked={draft.isRiichi}
            onChange={(e) => update({ isRiichi: e.target.checked })}
            className="size-4 rounded-sm border-surface-300"
          />
          {t("form.riichi")}
        </label>

        {draft.isRiichi && (
          <div>
            <label htmlFor="curated-ura-dora" className={labelClass}>
              {t("form.uraDoraMarkers")}
            </label>
            <input
              id="curated-ura-dora"
              type="text"
              value={draft.uraDoraMarkers}
              onChange={(e) => update({ uraDoraMarkers: e.target.value })}
              placeholder={t("form.uraDoraMarkersPlaceholder")}
              maxLength={PROBLEM_DRAFT_TEXT_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="curated-ura-dora-hint"
              className={tileInputClass}
            />
            <p id="curated-ura-dora-hint" className={hintClass}>
              {t("form.markersHint")}
            </p>
          </div>
        )}

        <div>
          <label htmlFor="curated-note" className={labelClass}>
            {t("form.note")}
          </label>
          <textarea
            id="curated-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("notePlaceholder")}
            maxLength={CURATED_PROBLEM_NOTE_MAX_LENGTH}
            rows={4}
            className={`${inputClass} resize-y`}
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending || parsed.isErr()}
            className={adminButtonClasses()}
          >
            {isPending ? t("form.saving") : t("form.save")}
          </button>
          <button
            type="button"
            onClick={() => router.push(LIST_PATH)}
            className={adminButtonClasses({ variant: "secondary" })}
          >
            {t("form.cancel")}
          </button>
        </div>
      </div>

      <section
        aria-labelledby="curated-preview-title"
        aria-live="polite"
        className="admin-panel space-y-3 p-5 sm:p-7"
      >
        <h3
          id="curated-preview-title"
          className="text-sm font-bold text-surface-900"
        >
          {t("form.preview")}
        </h3>
        {isBlank ? (
          <p className="text-sm text-surface-500">{t("form.previewEmpty")}</p>
        ) : parsed.isErr() ? (
          <p className="text-sm text-red-700">
            {/* 例: admin.curatedProblems.draftErrors.invalidHaiCount */}
            {t(`draftErrors.${parsed.error}`)}
          </p>
        ) : (
          <>
            <ProblemPreview request={parsed.value} />
            <p className="text-xs text-surface-500">{t("answersNote")}</p>
          </>
        )}
      </section>
    </div>
  );
}
