"use client";

import type { ScoreQuestion, TenpaiScoreQuestion } from "@mahjong-scoring/core";
import { HighlightPanel } from "@/app/[locale]/(user)/_components/highlight-panel";
import { LocaleHai } from "@/app/[locale]/(user)/_components/locale-hai";
import {
  useAgariTehaiPatternNotes,
  useTenpaiTehaiPatternNotes,
  type TehaiPatternNotesModel,
} from "@mahjong-scoring/features/board/use-tehai-pattern-notes";

/**
 * 手牌パターンの注意書きの囲み
 * 手牌パターン注意書き
 *
 * 点数を間違えやすい形（待ちの取り方で符が変わる・ロンで明刻になる・片和了り等）に
 * 当たる問題で、形の名前と短い説明を答え合わせに添える。当たらない問題（およそ
 * 4 問に 3 問）では何も描かない。
 *
 * 正誤で出し分けない。注意書きは問題の性質で、誤答の原因を言い当てるものではなく、
 * 誤答のときだけ出すと「これを間違えた」と読める。正解した人にも形の名前が残る。
 * 回答を受け付けている間は置かないこと — 「待ちの取り方で符が変わる」「ロンできない
 * 待ちがある」は答えを割る。
 *
 * 待ちの間で割れるパターン（聴牌形）は、役が付く待ちと付かない待ちを牌で並べる。
 * 文に牌を埋めず行に分けるのは、牌の枚数で文の長さが変わっても行の頭（牌）と
 * 一言の位置が揃うようにするため。
 */
function TehaiPatternNotes({ title, notes }: TehaiPatternNotesModel) {
  if (notes.length === 0) return undefined;

  return (
    <HighlightPanel>
      <h3 className="text-sm font-bold text-surface-900">{title}</h3>
      <ul className="mt-3 space-y-4">
        {notes.map((note) => (
          <li key={note.key} className="space-y-1">
            <p className="text-sm font-bold text-surface-900">{note.name}</p>
            <p className="text-sm leading-relaxed text-surface-700">
              {note.summary}
            </p>
            {note.rows.length > 0 && (
              <ul className="space-y-1 pt-1">
                {note.rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-surface-700"
                  >
                    <span className="flex items-end">
                      {row.hais.map((hai) => (
                        <LocaleHai key={hai} hai={hai} size="sm" />
                      ))}
                    </span>
                    {row.agariLabel !== undefined && (
                      <span className="text-surface-500">{row.agariLabel}</span>
                    )}
                    <span>{row.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </HighlightPanel>
  );
}

/**
 * 和了形の出題の注意書き
 * 和了形の注意書き
 *
 * 置き場所は面子分解のリンクと答え合わせの表の間。分解のモーダルの中に入れると、
 * 七対子が採用された手（七対子にも取れる二盃口）では分解の導線ごと出ず、注意書きも
 * 出せなくなる。
 */
export function AgariTehaiPatternNotes({
  question,
}: {
  readonly question: Readonly<ScoreQuestion>;
}) {
  return <TehaiPatternNotes {...useAgariTehaiPatternNotes(question)} />;
}

/**
 * 聴牌形の出題の注意書き
 * 聴牌形の注意書き
 *
 * 待ちの間で割れるパターンだけを出す。置き場所は待ち牌の答え合わせと、待ちごとの
 * 点数のタブの間 — 「どの待ちで役が付くか」を読んでからタブを見比べる順になる。
 */
export function TenpaiTehaiPatternNotes({
  question,
}: {
  readonly question: Readonly<TenpaiScoreQuestion>;
}) {
  return <TehaiPatternNotes {...useTenpaiTehaiPatternNotes(question)} />;
}
