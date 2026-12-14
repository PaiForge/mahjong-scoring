import type { YakuDetail } from "@mahjong-scoring/core";
import type { BreakdownSurface } from "@mahjong-scoring/features/results/breakdown-props";
import { useTierRounding } from "@mahjong-scoring/features/practice/han-count/use-tier-rounding";

import {
  YakuBreakdown,
  YakuBreakdownTable,
} from "../../components/yaku-breakdown";

/**
 * 翻数即答練習の翻数内訳表示（web の `HanBreakdown`）
 * 翻内訳表示（翻数即答）
 *
 * 表そのものは共通の {@link YakuBreakdown}。この練習だけが持つのは区分への
 * 丸めで、正解が満貫以上の区分のとき、合計の下へ「6〜7翻は 跳満」を
 * 結論として据える。結果画面の問題別一覧とトレーニングの答え合わせの両方から使う。
 */
export function HanBreakdown({
  yakuDetails,
  correctHan,
  surface,
}: {
  /** 役の内訳（ドラ・裏ドラを含む） */
  readonly yakuDetails: readonly YakuDetail[];
  /** 正解（`toHanCountAnswer` で区分に丸めた後） */
  readonly correctHan: number;
  /** 開いた内訳の表を載せる面（既定 `raised`）。白い面の中に置くときは `sunken` */
  readonly surface?: BreakdownSurface;
}) {
  // 区分への丸め（出す条件と文言）は web と共有する
  const conclusion = useTierRounding(yakuDetails, correctHan);

  return (
    <YakuBreakdown
      yakuDetails={yakuDetails}
      conclusion={conclusion}
      surface={surface}
    />
  );
}

/**
 * 翻数即答練習の翻数内訳の表（開閉の器なし。web の `HanBreakdownTable`）
 * 翻内訳表（翻数即答）
 *
 * 結果画面の問題別一覧では、答え合わせの正解の行の下に開く（開閉は答え
 * 合わせの行が持つ）ので表だけを使う。区分への丸めの結論は {@link HanBreakdown} と同じ。
 */
export function HanBreakdownTable({
  yakuDetails,
  correctHan,
}: {
  /** 役の内訳（ドラ・裏ドラを含む） */
  readonly yakuDetails: readonly YakuDetail[];
  /** 正解（`toHanCountAnswer` で区分に丸めた後） */
  readonly correctHan: number;
}) {
  const conclusion = useTierRounding(yakuDetails, correctHan);
  return (
    <YakuBreakdownTable yakuDetails={yakuDetails} conclusion={conclusion} />
  );
}
