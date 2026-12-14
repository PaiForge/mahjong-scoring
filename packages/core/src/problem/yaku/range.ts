import { YAKU_OPTION_GROUPS } from "../../core/yaku-names";

/**
 * 役選択練習の出題範囲の一覧（{@link YakuRange} の全値）
 * 役選択出題範囲一覧
 */
export const YAKU_RANGES = ["one-han", "two-han-plus", "all"] as const;

/**
 * 役選択練習の出題範囲（正解の役の門前翻数で区切る）
 * 役選択出題範囲
 *
 * - `one-han` — 正解が門前 1 翻の役だけの手（立直・門前清自摸和・断么九・平和・
 *   一盃口・役牌）。役牌と断么九の見分けが中心になる
 * - `two-han-plus` — 門前 2 翻以上の役を 1 つ以上含む手（対々和・三暗刻・混一色・
 *   三色同順など。役満も含む）。1 翻の役が一緒に成立していてもよい
 * - `all` — 範囲を絞らない。範囲を持つ前の出題と同じ
 *
 * 区切りは鳴いたときの翻数ではなく門前の翻数で見る。役の選択肢の見出し
 * （`YAKU_OPTION_GROUPS`）と同じ分け方で、鳴いて 1 翻に下がった三色同順も
 * 「2 翻の役」として 2 翻以上の範囲に入る。この練習が問うのは役の成否で、
 * 翻数を問うのは「役の翻数」の練習のため。
 *
 * 範囲は問題を作ってから選り分ける（{@link isYakuQuestionInRange}）。役を狙って
 * 手を組むわけではないので、2 翻以上の範囲でも対々和・三暗刻・混一色・三槓子が
 * 大半で、三色同順・一気通貫・平和はまれなまま。
 */
export type YakuRange = (typeof YAKU_RANGES)[number];

/** 役名（日本語の表示名）→ 門前翻数（役満は `YAKUMAN_HAN`） */
const MENZEN_HAN_BY_YAKU_NAME: ReadonlyMap<string, number> = new Map(
  YAKU_OPTION_GROUPS.flatMap((group) =>
    group.names.map((name) => [name, group.han] as const),
  ),
);

/**
 * 正解の役がその出題範囲に収まるか
 * 役選択範囲判定
 *
 * 選択肢に無い役名（起こらない想定）は翻数が分からないため、1 翻の範囲には
 * 入れず、2 翻以上の判定にも数えない。
 *
 * @param correctYakuNames - 問題の正解の役名（日本語の表示名）
 * @param range - 出題範囲
 */
export function isYakuQuestionInRange(
  correctYakuNames: readonly string[],
  range: YakuRange,
): boolean {
  if (range === "all") return true;
  const hans = correctYakuNames.map((name) =>
    MENZEN_HAN_BY_YAKU_NAME.get(name),
  );
  if (range === "one-han") return hans.every((han) => han === 1);
  return hans.some((han) => han !== undefined && han >= 2);
}
