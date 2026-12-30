"use client";

import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  detectAgariTehaiPatterns,
  detectTenpaiTehaiPatterns,
} from "@mahjong-scoring/core";
import type {
  AgariTehaiPatternQuestion,
  HaiKindId,
  TehaiPatternKey,
  TehaiPatternHit,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";

import { tehaiPatternNotesOf } from "./tehai-pattern-notes";

/** 注意書きの中の、牌の並びと一言の 1 行 */
export interface TehaiPatternNoteRow {
  /** 行を識別するキー（同じ注意書きの中で一意） */
  readonly id: string;
  readonly hais: readonly HaiKindId[];
  /** 「ツモ」「ロン」。和了方法で分かれ方が違うときだけ持つ */
  readonly agariLabel?: string;
  /** 「一盃口が付く」「ロンできない」 */
  readonly label: string;
}

/** 文言まで解決した注意書き 1 件 */
export interface TehaiPatternNoteView {
  readonly key: TehaiPatternKey;
  readonly name: string;
  readonly summary: string;
  readonly rows: readonly TehaiPatternNoteRow[];
}

/** {@link useAgariTehaiPatternNotes} / {@link useTenpaiTehaiPatternNotes} の戻り値 */
export interface TehaiPatternNotesModel {
  /** 囲みの見出し（「この形の注意点」） */
  readonly title: string;
  /** 注意書き。パターンが 1 つも付かない問題では空（置く側は囲みごと描かない） */
  readonly notes: readonly TehaiPatternNoteView[];
}

/** 判定結果を辞書の文言まで解決する（web とアプリで共有） */
function useTehaiPatternNotes(
  hits: readonly TehaiPatternHit[],
): TehaiPatternNotesModel {
  const t = useTranslations("tehaiPatterns");
  const notes = tehaiPatternNotesOf(hits).map(
    ({ key, yaku, henka = "yaku", comparisons }): TehaiPatternNoteView => ({
      key,
      // 例: tehaiPatterns.patterns.kata-agari.name / tehaiPatterns.patterns.ron-minkou.summary
      name: t(`patterns.${key}.name`, { yaku, henka }),
      summary: t(`patterns.${key}.summary`, { yaku, henka }),
      rows: comparisons.flatMap((comparison, index) => {
        const agariLabel =
          comparison.agari === "any" ? undefined : t(comparison.agari);
        return (["present", "absent"] as const).map(
          (side): TehaiPatternNoteRow => ({
            id: `${index}-${side}`,
            hais: comparison[side],
            agariLabel,
            // 例: tehaiPatterns.patterns.kata-iipeikou.present / tehaiPatterns.patterns.kata-agari.absent
            label: t(`patterns.${key}.${side}`, { yaku: comparison.yaku }),
          }),
        );
      }),
    }),
  );
  return { title: t("title"), notes };
}

/**
 * 和了形の出題に付く手牌パターンの注意書き
 * 和了形の注意書きモデル
 *
 * 判定は問題ごとに一度だけ行う。問題は盤面のストアが同じ参照で持ち続けるので、
 * 答え合わせの間の再描画では判定し直さない。
 */
export function useAgariTehaiPatternNotes(
  question: Readonly<AgariTehaiPatternQuestion>,
): TehaiPatternNotesModel {
  const hits = useMemo(() => detectAgariTehaiPatterns(question), [question]);
  return useTehaiPatternNotes(hits);
}

/**
 * 聴牌形の出題に付く、待ちの間で割れる手牌パターンの注意書き
 * 聴牌形の注意書きモデル
 *
 * 待ちごとの和了形に付くパターン（待ちの取り方で符が変わる形など）は含めない。
 * 聴牌形の答え合わせは待ちごとのタブを持ち、同じ囲みに全マスぶんを並べると
 * どのマスの話かが読めないため。
 */
export function useTenpaiTehaiPatternNotes(
  question: Readonly<TenpaiScoreQuestion>,
): TehaiPatternNotesModel {
  const hits = useMemo(() => detectTenpaiTehaiPatterns(question), [question]);
  return useTehaiPatternNotes(hits);
}
