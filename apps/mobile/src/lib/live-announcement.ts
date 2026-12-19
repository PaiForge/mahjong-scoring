/**
 * 出た時点で読ませる知らせ（`useLiveRegion`）を、いつ読むかの判定。
 *
 * フックから切り出して純粋関数にしているのは、テストが Node で `src` の下の `*.test.ts` だけを
 * 回し、react-native を import するファイルを検査できないため。判定を RN から切り離して、
 * 単体テストで固定する。そのためこのファイルは react-native を import しない。
 *
 * 規則:
 * - 読ませる文が無い（`message` が `undefined`）ときは読まない
 * - 初回（`previous` が無い）は `announceOnMount` のときだけ読む。常に出ている表示
 *   （活動のグラフ・役の並びのラベル）は、開いただけで読ませないために false にする
 *   （Android の live region も、中身が変わったときに読む）
 * - 以後は `message` か `signal` が直前と違うときだけ読む。同じ文の再描画では読み直さない。
 *   同じ文でも読み直したいとき（続けて正解した等）は、呼び出し側が `signal` を変える
 */

/** 判定に使う 1 回分の値 */
export interface AnnouncementState {
  /** 読ませる文。出していないときは `undefined` */
  readonly message: string | undefined;
  /** 同じ文でも読み直させたいときに変える値。`Object.is` で比べる */
  readonly signal: unknown;
}

/**
 * 今回読ませる文を返す。読まないときは `undefined`。
 *
 * `undefined` から文字列に変わったときは、`announceOnMount` が false でも読む
 * （初回ではなく、文が変わったことになるため）。
 */
export function nextAnnouncement(input: {
  /** 直前の effect の時点の値。初回は undefined */
  readonly previous: AnnouncementState | undefined;
  readonly current: AnnouncementState;
  readonly announceOnMount: boolean;
}): string | undefined {
  const { previous, current, announceOnMount } = input;
  if (current.message === undefined) return undefined;
  if (previous === undefined) {
    return announceOnMount ? current.message : undefined;
  }
  const changed =
    !Object.is(previous.message, current.message) ||
    !Object.is(previous.signal, current.signal);
  return changed ? current.message : undefined;
}
