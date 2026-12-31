import type { SanmaResultNotes } from "@mahjong-scoring/features/results/sanma-result-notes";

/**
 * 三麻の補足（ツモの合計と四麻との差・抜いた北がドラになること）の囲み
 * 三麻補足の囲み
 *
 * 回答欄は四麻と同じ「子から / 親から」のままなので、受け取る合計が四麻より
 * 少ないことは答え合わせで必ず見せる。本筋（正解と内訳）の隣に置く補助の面で、
 * 正誤の色は使わない。和了形の点数計算・点数即答・満貫以上の点数計算・翻数即答の
 * 答え合わせと問題別一覧が使う。
 *
 * @param notes - 添える文（`results/sanma-result-notes.ts` が組む）。四麻の問題・
 *   添える文が無い問題は undefined で、何も描かない
 */
export function SanmaResultNotesPanel({
  notes,
}: {
  readonly notes: SanmaResultNotes | undefined;
}) {
  if (notes === undefined) return undefined;
  return (
    <div className="space-y-1 rounded-panel border border-panel bg-brand-subtle px-4 py-3 text-sm">
      {notes.tsumoTotal && <p className="font-bold">{notes.tsumoTotal}</p>}
      {notes.tsumoLoss && (
        <p className="text-xs text-surface-700">{notes.tsumoLoss}</p>
      )}
      {notes.nukiPeiIsDora && (
        <p className="text-xs text-surface-700">{notes.nukiPeiIsDora}</p>
      )}
    </div>
  );
}
