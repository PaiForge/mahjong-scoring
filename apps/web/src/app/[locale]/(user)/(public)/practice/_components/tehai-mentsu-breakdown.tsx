"use client";

import { useTranslations } from "next-intl";
import type {
  HaiKindId,
  MentsuBreakdownCandidate,
} from "@mahjong-scoring/core";
import { Furo } from "@pai-forge/mahjong-react-ui";
import { LocaleHai } from "@/app/[locale]/(user)/_components/locale-hai";
import { ReferenceLinkButton } from "@/app/[locale]/(user)/_components/reference-link-button";
import {
  DataTable,
  DataTableHeaderCell,
} from "@/app/[locale]/(user)/_components/data-table";
import { InfoModal } from "@/app/[locale]/(user)/_components/info-modal";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";
import { TehaiHand } from "@/app/[locale]/(user)/(public)/_components/tehai-hand";
import { TilesIcon } from "@/app/[locale]/(user)/_components/icons/tiles-icon";
import { LightbulbIcon } from "@/app/[locale]/(user)/_components/icons/lightbulb-icon";
import { useFuHanOrder } from "@/app/_hooks/use-display-settings-store";
import { useMentsuBreakdown } from "@mahjong-scoring/features/board/use-mentsu-breakdown";
import type { TehaiMentsuBreakdownProps } from "@mahjong-scoring/features/board/tehai-mentsu-breakdown-props";
import { useTehaiPatternEmphasis } from "@mahjong-scoring/features/board/use-tehai-pattern-notes";

/**
 * 面子・雀頭1つ分の行
 *
 * 牌の並びを左、種別ラベルを右に置く。面子の横幅は形により変わる
 * （順子3枚 〜 明槓の横牌入り4枚）ため、桁揃えは表の列幅に任せる。
 * 横向きの牌は縦に短いので下端で揃える。
 */
function BreakdownRow({
  label,
  emphasized,
  children,
}: {
  readonly label: string;
  /** 手牌パターンの根拠の行か。琥珀色の地にする（注意書きの囲みと同じ色） */
  readonly emphasized: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <tr className={emphasized ? "bg-amber-50" : "bg-white"}>
      <td className="px-4 py-2">
        <div className="flex items-end">{children}</div>
      </td>
      <td className="px-4 py-2 text-right text-surface-600">{label}</td>
    </tr>
  );
}

/**
 * 手牌の中にある牌の並び
 *
 * 和了牌の位置にだけ枠を付ける。同じ牌種が複数の面子にあっても枠は
 * 1箇所で、どの面子を和了牌が完成させたのかが並びから読める。
 */
function ClosedTiles({
  hais,
  agariHaiIndex,
}: {
  readonly hais: readonly HaiKindId[];
  readonly agariHaiIndex?: number;
}) {
  return (
    <>
      {hais.map((kindId, i) => (
        <LocaleHai
          key={i}
          hai={kindId}
          size="sm"
          highlighted={i === agariHaiIndex}
        />
      ))}
    </>
  );
}

/**
 * 手牌の面子・雀頭分解表示
 * 面子分解表示
 *
 * 結果の問題詳細で、理牌された手牌を「4面子1雀頭」に分けて見せる導線。
 * 右寄せの「面子分解」リンク（{@link ReferenceLinkButton}。答え合わせの表の
 * 「点数表を確認」等と同じ補助リンクの姿）を押すとモーダルで分解を開く。
 * どの牌がどの面子を構成するかが並びから読めるようになり、符・翻の内訳と
 * 手牌が結びつく。
 *
 * 置き場所は手牌の直下が基本（和了形の点数計算）。手牌そのものの分け方
 * なので、手牌から離すほど何を分けたのかが読みにくい。聴牌形の点数計算だけは
 * 手牌の直下に置けない — 分解は和了牌と和了方法で決まり、同じ聴牌形でも
 * 待ちごとに完成形が違うため、上に出ている 13 枚の聴牌形には 1 つの分解が
 * 対応しない。あちらは選んだマスのタブと地続きのパネルの末尾、そのマスの
 * 答え合わせの表の直下に置く（パネルの一部として、どの和了形の分解かが
 * 選んだタブから分かる。タブと表の間に挟むとつながりが 1 行ぶん切れる）。
 * 2 画面で位置が違うのは揃え忘れではなくこの制約による。
 *
 * トレーニング・模試の答え合わせ（盤面が止まっている間）では盤面の末尾、
 * 符・翻の内訳の直上に置く。手牌からは離れるが、開示の瞬間に回答欄や
 * 選択肢を動かさないことを優先する — 押したばかりのボタンとその下が
 * 動くのが最も目立つ。並びは結果ページの問題詳細と同じ「面子分解 →
 * 内訳」に揃える。
 *
 * リンクのタップ領域は 1 行ぶん（`hitArea="row"`）取る。表の外で 1 行を
 * 占め、すぐ下に翻数・符の内訳の開閉行と「次の問題へ」が続くため、文字の
 * 高さだけでは隣の行やボタンに指が流れる（{@link import("./breakdown-panel").BreakdownPanel} の入口と同じ理由）。
 *
 * 分解は resolveMentsuBreakdowns が返す、ライブラリが点数計算で評価した
 * 和了解釈に基づく。面子分解は一意ではなく（さらに同じ分解でも和了牌を
 * どのブロックに入れたかで待ち・明暗が変わる）、独自に分解すると符内訳と
 * 食い違う分割を出しかねないため。変則手（七対子・国士無双）や
 * 分解を復元できない手牌では導線ごと何も描画しない。
 *
 * 解釈が複数ある手では、候補を高点法の順にタブで並べて切り替えられる。
 * 最も高い点数になる解釈には「最高点」のバッジを付け、同じ点数の解釈には
 * 同じバッジを付ける — 高点法では同順位で、先頭だけが正解ではないため。
 * バッジは文字で、絵文字（⭐）にしない。絵文字は OS ごとに別の絵になり、
 * 印の意味を文章で補う必要が出る。文字のバッジなら凡例が要らない。
 * タブの文言は「30符 2翻」のように符と翻で、並び順は表示設定に従う。
 * 解釈が 1 つしか無い手ではタブを出さず、従来どおり表だけを出す。
 *
 * 牌の並べ方とラベルは手牌での見え方に揃える。副露と槓子は卓と同じく
 * 鳴き元の牌を倒して並べ（暗槓は両端が伏せ牌）、刻子・槓子のラベルは
 * 明暗を書き分ける。符内訳が「明刻子」と呼んでいる面子をここで単に
 * 「刻子」と出すと、同じ手牌の説明が2箇所で食い違って見える。
 *
 * 分解の上には分ける前の手牌を理牌した並び・正規の向き（{@link TehaiHand}）で置き、
 * 盤面までスクロールして戻らなくても何を分けたのかが読めるようにする。練習の
 * 盤面が手牌の上下をランダムにしていても、ここは見せ方を当てない（解説は
 * 面子の並びを読むためのもので、見せ方のコンテキストを読まない）。
 * 主役は分解なので、手牌は折り返さず幅に収まる倍率まで縮めてよい。
 *
 * 和了牌には枠を付ける。ツモ・ロンのどちらだったかは盤面が既に示して
 * いるので、モーダル側で言い直さない。
 *
 * 出題（`patternQuestion`）を渡した面では、間違えやすい形の根拠を表に添える。
 * 解釈の間で割れる形は、表示中の解釈の待ちと待ち符（または刻子の数）を表の上に
 * 一言で出す — 候補を切り替えるとこの一言も変わり、何が割れているのかが読める。
 * 採用解釈の性質の形（ロンで明刻になる刻子・平和を消す雀頭と待ち）は、根拠の行を
 * 琥珀色にする。形の名前と説明は答え合わせの注意書き（`TehaiPatternNotes`）が
 * 持つので、ここでは名前と根拠だけにする。渡すのは点数を問う答え合わせだけで、
 * 面子分解を共有する他の盤面には何も足さない。
 *
 * 回答を受け付けている間は原則置かないこと。待ちや符を問う練習では分解が
 * 答えを割ってしまう。出すのは正解を開示する文脈（結果の問題詳細と、
 * トレーニング・模試で止まっている間）に限る。例外は和了形の点数計算の
 * ヒントで、`hint` を立てて置く（入口の文言を変え、符と翻を書いた候補の
 * 切り替えを伏せる。範囲の根拠は {@link TehaiMentsuBreakdownProps} の `hint`）。
 */
export function TehaiMentsuBreakdown({
  tehai,
  context,
  hint = false,
  patternQuestion,
}: TehaiMentsuBreakdownProps) {
  const t = useTranslations("common");
  const {
    candidates,
    selected,
    select,
    isOpen,
    open,
    close,
    mentsuLabel,
    fuHanLabel,
  } = useMentsuBreakdown(tehai, context, useFuHanOrder());
  // ヒントは高点法の先頭の解釈だけを見せる（候補を選ぶタブを出さない）
  const shown = hint ? candidates[0] : selected;
  // ヒントでは強調しない（待ち符や明暗の読み方は答えそのもの）
  const emphasis = useTehaiPatternEmphasis(
    hint ? undefined : patternQuestion,
    shown,
  );
  if (shown === undefined) return undefined;

  const candidateLabel = (candidate: MentsuBreakdownCandidate) => {
    const fuHan = fuHanLabel(candidate);
    if (!candidate.isBest) return fuHan;
    // バッジは枠と文字を currentColor で描き、選択中（緑地に白）と未選択
    // （淡い地に濃い文字）のどちらでも読めるようにする
    return (
      <span className="inline-flex items-center gap-1">
        {fuHan}
        <span className="rounded-full border border-current px-1.5 text-[10px] leading-4">
          {t("mentsuBreakdownBest")}
        </span>
      </span>
    );
  };

  const { breakdown } = shown;
  const showsCandidateTabs = !hint && candidates.length > 1;

  return (
    <div className="flex justify-end">
      <ReferenceLinkButton
        hitArea="row"
        icon={
          // ヒントの入口は電球（レッスンの確認問題のヒントと同じ記号）
          hint ? (
            <LightbulbIcon className="size-3.5 shrink-0" />
          ) : (
            <TilesIcon className="size-3.5 shrink-0" />
          )
        }
        label={t(hint ? "mentsuBreakdownHint" : "mentsuBreakdown")}
        onClick={open}
      />
      <InfoModal
        isOpen={isOpen}
        onClose={close}
        title={t("mentsuBreakdown")}
        closeLabel={t("close")}
      >
        <div className="space-y-3">
          {/* 分ける前の手牌。主役は下の分解なので、折り返さず幅に収まる
              倍率まで縮める（TehaiHand の自動スケール） */}
          <TehaiHand
            tehai={tehai}
            agariHai={context.agariHai}
            agariLabel={context.isTsumo ? t("tsumo") : t("ron")}
            agariLabelTone="light"
          />
          {showsCandidateTabs && (
            /* 候補は高点法の順。横に収まらない数になることは稀だが、
               端末幅で折り返さず横に流す */
            <div className="overflow-x-auto">
              <ToggleGroup
                options={candidates.map((c) => ({
                  value: c.key,
                  label: candidateLabel(c),
                }))}
                selected={shown.key}
                onChange={select}
              />
            </div>
          )}
          {emphasis.lines.length > 0 && (
            <ul className="space-y-1 text-sm text-surface-700">
              {emphasis.lines.map((line) => (
                <li
                  key={line.key}
                  className="flex flex-wrap items-center gap-x-2"
                >
                  <span className="font-bold text-surface-900">
                    {line.name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {line.pointsAtRows && (
                      // 表の行と同じ色の見本。文字だけだとどの色の話かが分からない
                      <span
                        aria-hidden
                        className="inline-block size-3 rounded-sm border border-amber-300 bg-amber-50"
                      />
                    )}
                    {line.detail}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {/* 雀頭と4面子を1行ずつ縦に積む。上の手牌の左から右と同じ順
              （手の内は雀頭も含めて理牌の順、副露はその後）にし、表の行を
              手牌の中で探さずに済むようにする */}
          <DataTable
            header={
              <>
                <DataTableHeaderCell align="left">
                  {t("mentsuBreakdownColHai")}
                </DataTableHeaderCell>
                <DataTableHeaderCell align="right">
                  {t("mentsuBreakdownColType")}
                </DataTableHeaderCell>
              </>
            }
          >
            {breakdown.blocks.map(({ kind, row }, i) =>
              kind === "Jantou" ? (
                <BreakdownRow
                  key={i}
                  label={t("jantou")}
                  emphasized={emphasis.rowIndexes.includes(i)}
                >
                  <ClosedTiles
                    hais={row.hais}
                    agariHaiIndex={row.agariHaiIndex}
                  />
                </BreakdownRow>
              ) : (
                <BreakdownRow
                  key={i}
                  label={mentsuLabel(row)}
                  emphasized={emphasis.rowIndexes.includes(i)}
                >
                  {row.isExposed ? (
                    <Furo
                      mentsu={row.mentsu}
                      furo={row.mentsu.furo}
                      size="sm"
                    />
                  ) : (
                    <ClosedTiles
                      hais={row.mentsu.hais}
                      agariHaiIndex={row.agariHaiIndex}
                    />
                  )}
                </BreakdownRow>
              ),
            )}
          </DataTable>
        </div>
      </InfoModal>
    </div>
  );
}
