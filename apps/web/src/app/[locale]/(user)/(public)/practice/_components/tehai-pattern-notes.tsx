"use client";

import { RelatedPracticeLinks } from "./related-practice-links";
import { useTehaiPatternGuideModal } from "./tehai-pattern-guide-modal-provider";
import type { ReactNode } from "react";

import { useId, useMemo, useState } from "react";
import type {
  AgariTehaiPatternQuestion,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import {
  restoreAgariTehaiPatternQuestion,
  type ScoreQuestionResult,
} from "@mahjong-scoring/features/results/score-question-result";
import { useLocale, useTranslations } from "next-intl";
import { glossaryLinkTarget } from "@/app/[locale]/(user)/_components/glossary/_lib/glossary-link-target";
import { TermText } from "@/app/[locale]/(user)/_components/glossary/term-text";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import {
  isTehaiPatternGuideKey,
  tehaiPatternGuideHref,
} from "@mahjong-scoring/features/tehai-patterns/guides";
import { LocaleHai } from "@/app/[locale]/(user)/_components/locale-hai";
import {
  useAgariTehaiPatternNotes,
  useTenpaiTehaiPatternNotes,
  type TehaiPatternNotesModel,
} from "@mahjong-scoring/features/board/use-tehai-pattern-notes";

/**
 * 手牌パターンの注意書き（開閉する 1 行と、開いたときの面）
 * 手牌パターン注意書き
 *
 * 点数を間違えやすい形（待ちの取り方で符が変わる・ロンで明刻になる・片和了り等）と、
 * 別の待ちで和了ると役・翻・符が変わる形（和了形だけ）に当たる問題で、形の名前と短い
 * 説明を答え合わせに添える。当たらない問題（和了形ではおよそ 10 問に 7 問）では何も
 * 描かない。後者は間違えやすさに依らず必ず入口を出す。変わる待ちの問題（「次に解く」）
 * へ誘導するのが目的で、入口が無いとその待ちを解く機会に気づけない。
 *
 * 既定では閉じていて、入口の 1 行（見出しと形の名前）だけを答え合わせの末尾、
 * 「次の問題へ」の直上に置く。答え合わせの表の面があるときはその面の中、「内訳を確認」の
 * 下に区切り線を挟んで置く（`ResultDisplay` の `notes`）。面の外に枠なしの 1 行で
 * 置くと、上の表の面から外れた地の文に見えて目に留まらない。形の名前は淡い緑の
 * 小さなタグ（`brand-subtle`）にし、閉じたままでも注意点のある問題だと分かるようにする。答え合わせでまず読むのは正解と自分の回答で、
 * 注意書きを表の上に開いたまま置くと、当たる問題のたびに表が下へ押し出されて
 * 画面を占める。入口に形の名前を出すので、閉じたままでも何の形かは分かり、
 * 説明を読みたいときだけ開く。入口の行も開いた面も内訳（`BreakdownPanel`）と同じ姿に
 * 揃える（面は枠なしの淡い灰）。開いた面は形の説明と「次に解く」（関連問題のカード。
 * `RelatedPracticeLinks`）の 2 段で、区切り線で分ける。琥珀色の囲み（`HighlightPanel`）にはしない — 補足で
 * あって、翻数・符・点数の表より目立つと、それらより重要な情報に見える。
 * 問題が変わったら閉じた状態に戻る（開閉を、開いた問題と結び付けて持つ）。
 *
 * 正誤で出し分けない。注意書きは問題の性質で、誤答の原因を言い当てるものではなく、
 * 誤答のときだけ出すと「これを間違えた」と読める。正解した人にも形の名前が残る。
 * 回答を受け付けている間は置かないこと — 「待ちの取り方で符が変わる」「ロンできない
 * 待ちがある」は答えを割る。
 *
 * 待ちの間で割れるパターン（聴牌形）は、役が付く待ちと付かない待ちを牌で並べる。
 * 文に牌を埋めず行に分けるのは、牌の枚数で文の長さが変わっても行の頭（牌）と
 * 一言の位置が揃うようにするため。
 *
 * 説明文の語（明刻・平和・待ち等）は用語集へリンクする（辞書の `[[slug|表示語]]`）。
 * 置く画面の入口のレイアウト（`TehaiPatternTermsLayout`）が用語のモーダルを持つので、
 * 押しても盤面を離れずに意味を確かめられる。用語集に無い語（片和了り・高め）は張らない。
 *
 * 解説ページを持つ形（`tehai-patterns/guides.ts`）には、説明の下に「この形の解説を読む」を
 * 置く。押すと解説のモーダル（`TehaiPatternGuideModalProvider`）が要点を出し、
 * ページへはそのモーダルの中から進む。用語のリンクと同じ扱いで、要点で足りる人は
 * 盤面に残り、トレーニングを中断してでも読みたい人だけが自分で離れる。解説ページを
 * その言語で出していないときは置かない。
 *
 * @param question - 開閉を結び付ける出題。別の出題に変わると閉じる
 * @param flush - 左右の余白を持たない（枠の無い並びに置くとき）
 */
function TehaiPatternNotes({
  title,
  notes,
  question,
  flush = false,
  children,
}: TehaiPatternNotesModel & {
  readonly question: object;
  readonly children?: ReactNode;
  readonly flush?: boolean;
}) {
  const [openedFor, setOpenedFor] = useState<object | undefined>(undefined);
  const t = useTranslations("tehaiPatterns");
  const locale = useLocale();
  const isOpen = openedFor === question;
  const panelId = useId();
  if (notes.length === 0) return undefined;
  // 形が 1 つなら入口の行が名前を言っているので、面の中では繰り返さない。
  // 複数のときは、どの説明がどの形のものかを分ける小見出しとして要る
  const showsNames = notes.length > 1;

  return (
    // 左右の余白は答え合わせの表の枠の内側（p-4）と同じ。入口の文字の頭を、枠の中の
    // 「内訳を確認」と揃える。枠の無い並び（結果ページの問題別一覧）では余白を持たない
    <div className={flush ? undefined : "px-4"}>
      <button
        type="button"
        onClick={() => setOpenedFor(isOpen ? undefined : question)}
        aria-expanded={isOpen}
        // 面は開いたときだけ描くので、閉じている間は指す先が無い
        aria-controls={isOpen ? panelId : undefined}
        // 上下の余白は、形の名前が 2 つ以上付いて折り返したときに上の線へ詰まらないため。
        // 1 行のときは min-h-11 に収まり、高さは変わらない
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 py-2 text-left text-sm text-surface-600 transition-colors hover:text-foreground"
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{title}</span>
          {notes.map((note) => (
            <span
              key={note.key}
              className="rounded-md bg-brand-subtle px-2 py-0.5 text-xs font-bold text-brand-subtle-foreground"
            >
              {note.name}
            </span>
          ))}
        </span>
        <svg
          className={`size-4 shrink-0 text-surface-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {isOpen && (
        <div id={panelId} className="space-y-4 rounded-panel bg-surface-50 p-3">
          <ul className="space-y-4">
            {notes.map((note) => (
              <li key={note.key} className="space-y-1">
                {showsNames && (
                  <p className="text-sm font-bold text-surface-900">
                    {note.name}
                  </p>
                )}
                <p className="text-sm leading-relaxed text-surface-700">
                  <TermText>{note.summary}</TermText>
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
                          <span className="text-surface-500">
                            {row.agariLabel}
                          </span>
                        )}
                        <span>{row.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <TehaiPatternGuideLink
                  patternKey={note.key}
                  locale={locale}
                  label={t("readGuide")}
                />
              </li>
            ))}
          </ul>
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * 解説へのリンク
 *
 * 用語リンク（`TermLink`）と同じ作り: 常に本物の `<a href>` を描き、解説の
 * モーダルを持つプロバイダが上にいるときだけ左クリックを奪ってモーダルを開く。
 * 修飾キー付きのクリックや中クリックは奪わない（新しいタブで開ける）。
 * ページを持たない形・その言語で出していないときは描かない。
 */
function TehaiPatternGuideLink({
  patternKey,
  locale,
  label,
}: {
  readonly patternKey: TehaiPatternNotesModel["notes"][number]["key"];
  readonly locale: string;
  readonly label: string;
}) {
  const modal = useTehaiPatternGuideModal();
  if (!isTehaiPatternGuideKey(patternKey)) return undefined;
  const navTarget = glossaryLinkTarget(
    tehaiPatternGuideHref(patternKey),
    locale,
  );
  if (navTarget.crossLocale) return undefined;
  const opensModal = modal?.hasGuide(patternKey) ?? false;
  return (
    <p className="pt-1 text-sm">
      <a
        href={navTarget.href}
        className={TEXT_LINK_CLASSES}
        onClick={(event) => {
          if (!opensModal) return;
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          if (event.button !== 0) return;
          event.preventDefault();
          modal?.openGuide(patternKey);
        }}
      >
        {label}
      </a>
    </p>
  );
}

/**
 * 和了形の出題の注意書き
 * 和了形の注意書き
 *
 * 置き場所は答え合わせの面の末尾（`ResultDisplay` の `notes`。内訳の入口の下）で、
 * 「次の問題へ」の直上。面を持つ盤面（模試・トレーニングの `AnswerReviewPanel`）では
 * その面の末尾に `flush` で置く。分解のモーダルの中に入れると、
 * 七対子が採用された手（七対子にも取れる二盃口）では分解の導線ごと出ず、注意書きも
 * 出せなくなる。
 */
export function AgariTehaiPatternNotes({
  question,
  flush,
}: {
  readonly question: Readonly<AgariTehaiPatternQuestion>;
  readonly flush?: boolean;
}) {
  return (
    <TehaiPatternNotes
      {...useAgariTehaiPatternNotes(question)}
      question={question}
      flush={flush}
    >
      <RelatedPracticeLinks source={{ kind: "agari", question }} />
    </TehaiPatternNotes>
  );
}

/**
 * チャレンジの結果の振り返り（問題別一覧）に置く注意書き
 * 結果の注意書き
 *
 * 保存された結果から判定に要る項目を復元して、和了形と同じ注意書きを出す。出題を
 * 持たない結果（点数表早引き）では何も描かない。復元は結果ごとに一度だけ行う —
 * 描画のたびに作り直すと、開閉を結び付けている出題が毎回別物になって開けない。
 */
export function ScoreResultTehaiPatternNotes({
  result,
}: {
  readonly result: ScoreQuestionResult;
}) {
  const question = useMemo(
    () => restoreAgariTehaiPatternQuestion(result),
    [result],
  );
  if (question === undefined) return undefined;
  return <AgariTehaiPatternNotes question={question} flush />;
}

/**
 * 聴牌形の出題の注意書き
 * 聴牌形の注意書き
 *
 * 待ちの間で割れるパターンだけを出す。置き場所は待ちごとの点数のパネルの下、
 * 「次の問題へ」の直上。
 */
export function TenpaiTehaiPatternNotes({
  question,
  flush,
}: {
  readonly question: Readonly<TenpaiScoreQuestion>;
  readonly flush?: boolean;
}) {
  return (
    <TehaiPatternNotes
      {...useTenpaiTehaiPatternNotes(question)}
      question={question}
      flush={flush}
    >
      <RelatedPracticeLinks source={{ kind: "tenpai", question }} />
    </TehaiPatternNotes>
  );
}
