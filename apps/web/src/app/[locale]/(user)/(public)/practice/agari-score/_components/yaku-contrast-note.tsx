"use client";

import type { ScoreQuestion } from "@mahjong-scoring/core";
import { useYakuContrastNote } from "@mahjong-scoring/features/practice/use-yaku-contrast-note";
import type { PracticeTopic } from "@mahjong-scoring/features/practice/yaku-practice";

/**
 * 役別の練習の答え合わせに添える「この手は◯◯が付く／付かない」の説明
 * 役の対照の説明
 *
 * 成立する手と成立しない手を見比べる役（平和・断么九・一盃口・三色同順・一気通貫）の
 * 練習でだけ出る。付く手と付かない手が混ざるので、答え合わせの表のすぐ下で
 * どちらだったかを言い、待ちが変わると逆になる牌と役の条件を添える。
 * 文言の組み立ては features の `useYakuContrastNote`（アプリと共有）。
 *
 * @param question 答え合わせ中の出題（未回答のうちは描かない。役の有無が答えになる）
 */
export function YakuContrastNote({
  topic,
  question,
}: {
  readonly topic: PracticeTopic;
  readonly question: Readonly<ScoreQuestion>;
}) {
  const note = useYakuContrastNote(topic, question);
  if (!note) return null;
  return (
    <div
      role="note"
      data-testid="yaku-contrast-note"
      className="space-y-1 rounded-xl border border-panel p-4 text-sm"
    >
      <p className="text-base font-bold">{note.headline}</p>
      {note.otherWaits && <p>{note.otherWaits}</p>}
      <p className="text-surface-600">{note.condition}</p>
    </div>
  );
}
