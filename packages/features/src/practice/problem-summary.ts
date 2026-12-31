/**
 * 問題の条件の要約（盤面から読める条件だけ）
 * 問題条件要約
 *
 * 問題のページの title・description・ページ下部の「この問題の条件」は、すべて
 * {@link problemSummaryOf} の結果から作る。問題を解く前の人・クローラー・SNS の
 * プレビューが読む文なので、正解・役・符・待ち・裏ドラ表示牌を入れない。
 *
 * - **引数は盤面（`PracticeProblemArchiveRequest`）だけに限る。** 正解や待ちを持つ
 *   `ScoreQuestion` / `TenpaiScoreQuestion` を受け取らないので、正解が要約に紛れ込む
 *   経路が型のうえで無い。「便利だから」と問題を引数に足さない
 * - **裏ドラ表示牌は盤面にあるが出力に入れない。** 聴牌形では待ちを答えるまで裏ドラを
 *   伏せるので、ページの文に出すと盤面で伏せる意味が無くなる。リーチは有無だけを出す
 * - **鳴き元・鳴いた牌も入れない。** 点数に効かず、文字で読む条件としては要らない
 * - **三麻の盤面なら、抜いた北の枚数を持つ。** 盤面に見えている条件で、三麻である
 *   ことを知らないと点数を答えられない（ツモの支払いが違う）
 * - 将来 OGP 画像を作るときも、この関数の結果だけから描く。画像の側で盤面を読み直すと、
 *   伏せるものの判断が 2 箇所に分かれる
 *
 * 牌と風の名前は持たず牌種 ID のまま返す。文字にするのは描く側で、辞書のキーは
 * `tiles/tile-name-key.ts` の `tileNameKey`、文は辞書の `problem` から引く。
 */
import type {
  ArchivedMeld,
  ArchiveKind,
  PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";

/**
 * 盤面から読める条件だけ。正解・役・符・待ち・裏ドラ表示牌を持たない
 * 問題条件
 */
export interface ProblemSummary {
  readonly kind: ArchiveKind;
  /** 場風（風牌の牌種 ID） */
  readonly bakaze: number;
  /** 自風（風牌の牌種 ID） */
  readonly jikaze: number;
  /** 和了牌と和了り方。和了形だけが持つ（聴牌形では待ちが問いなので持たない） */
  readonly agari?: { readonly hai: number; readonly isTsumo: boolean };
  readonly isRiichi: boolean;
  /** 純手牌（理牌済み。和了形は和了牌を含む） */
  readonly closed: readonly number[];
  /** 副露・槓（鳴いた順。牌種 ID の列と種別だけ） */
  readonly exposed: readonly {
    readonly type: ArchivedMeld["type"];
    readonly hais: readonly number[];
  }[];
  /** 表ドラ表示牌（盤面の順） */
  readonly doraMarkers: readonly number[];
  /** 三麻の問題だけが持つ */
  readonly sanma?: {
    /** 抜いた北の枚数（0〜4） */
    readonly nukiPeiCount: number;
  };
}

/**
 * 盤面から、問題を解く前に見せてよい条件だけを取り出す
 * 問題条件抽出
 *
 * 純手牌・副露・ドラ表示牌は盤面の並びのまま写す（保存済みの盤面は理牌済み）。
 *
 * @param request 保存の検証を通った盤面
 */
export function problemSummaryOf(
  request: PracticeProblemArchiveRequest,
): ProblemSummary {
  const { hand, bakaze, jikaze, riichi, doraMarkers } = request.payload;
  return {
    kind: request.kind,
    bakaze,
    jikaze,
    ...(request.kind === "agari-score" && {
      agari: {
        hai: request.payload.agariHai,
        isTsumo: request.payload.isTsumo,
      },
      ...(request.payload.sanma !== undefined && {
        sanma: { nukiPeiCount: request.payload.sanma.nukiPeiCount },
      }),
    }),
    isRiichi: riichi !== null,
    closed: [...hand.closed],
    exposed: hand.exposed.map(({ type, hais }) => ({ type, hais: [...hais] })),
    doraMarkers: [...doraMarkers],
  };
}
