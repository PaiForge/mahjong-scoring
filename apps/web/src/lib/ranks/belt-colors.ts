import type { RankSlug } from "@mahjong-scoring/features/ranks/registry";

/**
 * 段級位の帯色 1 色分（用途ごとの Tailwind クラス）
 * 帯色クラス組
 *
 * 塗りと枠を別々の定数に分けず 1 つの組で持つ。Tailwind の JIT は
 * `` `border-${color}` `` のように組み立てたクラス名を見つけられないため
 * どちらもリテラルで書く必要があり、別々に置くと `bg-orange-500` と
 * `border-sky-500` のような食い違いが黙って通ってしまう。
 */
interface BeltColorClasses {
  /**
   * 帯そのものの塗り（バッジの円・カード上端の帯・段級位ピル）。
   *
   * ダークでも塗りは変えない。カードの地（ダークは濃紺）に埋もれる色だけ
   * （初段の黒・無級のグレー）は `dark:ring-1` で外側に 1px の縁を添える。
   */
  readonly bg: string;
  /** 帯色でカードを縁取るときの枠（埋もれる色だけダークで縁と同じ色に上げる） */
  readonly border: string;
  /**
   * 段級位のカードの上端に敷く帯（`border-t-*` の色だけ）。埋もれる色だけ
   * ダークで縁と同じ色に上げる
   */
  readonly borderTop: string;
  /**
   * 帯色でカードの面を染めるときの塗り（100 — 帯色の淡い側）。
   *
   * 帯そのものの色（`bg` の 500）は白いカードの中で濃く浮くため、面には
   * 使わない。帯の色は枠が持ち、面は同じ色相の淡い側に寝かせる
   * （`buttonVars` の `--belt-fill` と同じ考え方）。
   *
   * ダークでは「淡い側」を地に馴染む暗い側（950。初段は 900）に読み替える。
   * 100 のままだとダークのカードの中で明るい面だけが浮く。
   */
  readonly tint: string;
  /**
   * 淡い塗り（`tint`）の上に載せる文字（800）。
   *
   * `foreground`（白）は帯そのものの濃い色に載せる前提なので、淡い面では
   * 読めない。100 の面に載せた 800 は 4 色いずれも 6.3:1 以上で AA を満たす。
   *
   * ダークでは同じ色相の明るい側（300。1級は 200・初段は 100）に替える。
   * 暗い面（950 / 900）に対し、5級 9.2:1・4級 8.1:1・3級 11.0:1・2級 10.7:1・
   * 1級 12.0:1・初段 16.0:1。
   */
  readonly tintText: string;
  /**
   * 帯色のボタン（`buttonClasses({ variant: "belt" })`）が読む CSS 変数。
   *
   * ボタンは塗り・hover・文字・枠の 4 箇所を帯色で塗り分ける
   * ため、クラスを並べると級が増えるたびに 4 箇所へ同じ色を書くことになる。
   * どこをどう塗るかはボタン側の知識なので、ここは色の値だけを変数で渡す。
   *
   * - `--belt-fill` 塗り（100 — 帯色の淡い側）
   * - `--belt-fill-hover` hover の塗り（200）
   * - `--belt-text` 淡い塗りに載せる文字（800）
   * - `--belt-edge` 枠（500 — 帯そのものの色）
   *
   * 塗りが帯そのもの（`bg` の 500）ではなく 100 なのは、白いカードの中で
   * 500 の面が濃く浮くため。帯の色は枠が持ち、面は同じ色相の
   * 淡い側に寝かせる。文字は 800 で、静止時（100 の面）6.3:1 以上・
   * hover（200 の面）5.4:1 以上と、4 色いずれも AA を保つ。
   *
   * ダークでは `dark:[--belt-fill:…]` で 4 つとも差し替える。塗りは 950、
   * hover は 900、文字は `tintText` と同じ明るい側、枠は帯そのものの色
   * （茶は 800 だと地に沈むので 700、黒は縁と同じ stone-400）。文字は
   * hover（900 の面）でも 5.5:1 以上。
   */
  readonly buttonVars: string;
}

/**
 * 段級位の帯色 — 段級位 UI の配色の単一の真実のソース
 * 段級位帯色
 *
 * @description
 * 道場の現在の段級位バッジ・昇級試験カード・マイページの段級位ピルが引く。
 * 参考プロジェクト（blindfold-chess）の帯色体系に合わせており、5級は
 * オレンジ・4級は青・3級は黄・2級は緑・1級は茶・初段は黒。段級位が増える
 * たびにここへ 1 行足す（`Record<RankSlug, ...>` なので追加漏れはコンパイルで
 * 落ちる）。
 *
 * @design セマンティックトークンではなく Tailwind の既定色を直接使う理由
 *
 * `globals.css` は success / warning / destructive のような「意味を持つ色」を
 * トークン化し、Tailwind 既定の green-* / amber-* を直接書くことを禁じている。
 * ただし同じコメントが「章カテゴリや順位メダルのような区別のための色は対象外」
 * と断っている通り、帯色はそちら側 — 級どうしを見分けるための色であって、
 * 成功や警告のような状態を表さない。教本のセクション色
 * （`SECTION_CATEGORY_COLOR_CLASS`）と同じ扱いで、同じ書き方に揃えている。
 *
 * @design ダーク配色でも帯そのものの色は変えない
 *
 * 帯色は段級位の制度の色で、利用者が色で級を覚えている。そのためダークでも
 * 塗り（`bg`・`border`・`borderTop`）は同じ値のまま置き、変えるのは淡い面
 * （`tint`・ボタンの塗り）とその上の文字だけで、`dark:` で暗い側へ寄せる。
 * 初段の黒（stone-900）はダークのカードの地に対して 1.0:1 で見えなくなるが、
 * 黒を灰に変えると黒帯に読めなくなるため、塗りは黒のまま外側に 1px の
 * stone-400 の縁（`dark:ring-1`・枠は `dark:border-stone-400`）を添える。
 * `dark:` の値もリテラルで書く（組み立てると Tailwind が見つけられない）。
 */
const RANK_BELT_CLASSES: Readonly<Record<RankSlug, BeltColorClasses>> = {
  "kyu-5": {
    bg: "bg-orange-500",
    border: "border-orange-500",
    borderTop: "border-t-orange-500",
    tint: "bg-orange-100 dark:bg-orange-950",
    tintText: "text-orange-800 dark:text-orange-300",
    buttonVars:
      "[--belt-fill:var(--color-orange-100)] [--belt-fill-hover:var(--color-orange-200)] [--belt-text:var(--color-orange-800)] [--belt-edge:var(--color-orange-500)] dark:[--belt-fill:var(--color-orange-950)] dark:[--belt-fill-hover:var(--color-orange-900)] dark:[--belt-text:var(--color-orange-300)] dark:[--belt-edge:var(--color-orange-500)]",
  },
  "kyu-4": {
    bg: "bg-blue-500",
    border: "border-blue-500",
    borderTop: "border-t-blue-500",
    tint: "bg-blue-100 dark:bg-blue-950",
    tintText: "text-blue-800 dark:text-blue-300",
    buttonVars:
      "[--belt-fill:var(--color-blue-100)] [--belt-fill-hover:var(--color-blue-200)] [--belt-text:var(--color-blue-800)] [--belt-edge:var(--color-blue-500)] dark:[--belt-fill:var(--color-blue-950)] dark:[--belt-fill-hover:var(--color-blue-900)] dark:[--belt-text:var(--color-blue-300)] dark:[--belt-edge:var(--color-blue-500)]",
  },
  // 黄は他の級と同じく 500。yellow-500 に白を載せると 1.9:1 しか出ないが、
  // 帯色は「級を見分ける色」であって帯の上の文字で読ませるものではない
  // （級名は pill の中だけでなく必ず地の文か見出しにも出る）。600 に落として
  // 3級だけ色の明度が他の級とずれるより、参考プロジェクトと同じ帯色を保つ
  "kyu-3": {
    bg: "bg-yellow-500",
    border: "border-yellow-500",
    borderTop: "border-t-yellow-500",
    tint: "bg-yellow-100 dark:bg-yellow-950",
    tintText: "text-yellow-800 dark:text-yellow-300",
    buttonVars:
      "[--belt-fill:var(--color-yellow-100)] [--belt-fill-hover:var(--color-yellow-200)] [--belt-text:var(--color-yellow-800)] [--belt-edge:var(--color-yellow-500)] dark:[--belt-fill:var(--color-yellow-950)] dark:[--belt-fill-hover:var(--color-yellow-900)] dark:[--belt-text:var(--color-yellow-300)] dark:[--belt-edge:var(--color-yellow-500)]",
  },
  // 緑帯だけは Tailwind 既定の green-*（#22c55e）で、ブランドの primary-*
  // （#00904a）ではない。ブランドの緑はボタン＝「押して始める面」の色として
  // 取ってあり、帯に同じ色を回すと級のカードがボタンと同じ色を着てしまう。
  // green-500 は明度も彩度も高く黄緑寄りで、深緑のブランド色とは見分けが付く
  "kyu-2": {
    bg: "bg-green-500",
    border: "border-green-500",
    borderTop: "border-t-green-500",
    tint: "bg-green-100 dark:bg-green-950",
    tintText: "text-green-800 dark:text-green-300",
    buttonVars:
      "[--belt-fill:var(--color-green-100)] [--belt-fill-hover:var(--color-green-200)] [--belt-text:var(--color-green-800)] [--belt-edge:var(--color-green-500)] dark:[--belt-fill:var(--color-green-950)] dark:[--belt-fill-hover:var(--color-green-900)] dark:[--belt-text:var(--color-green-300)] dark:[--belt-edge:var(--color-green-500)]",
  },
  // 茶帯だけは帯そのものの色が 500 ではなく amber-800。Tailwind に茶の
  // スケールは無く、参考プロジェクトの茶（#92400e）がちょうど amber-800 に
  // あたる。500 に寝かせると 3級 の黄と見分けが付かなくなるため、色相ではなく
  // 明度で分けている（帯色は級を見分けるためのものなので、隣の級と混ざる方が
  // スケールの揃いより困る）。淡い側は同じ理由で 100 ではなく 200 を使う
  "kyu-1": {
    bg: "bg-amber-800",
    border: "border-amber-800",
    borderTop: "border-t-amber-800",
    tint: "bg-amber-200 dark:bg-amber-950",
    tintText: "text-amber-900 dark:text-amber-200",
    buttonVars:
      "[--belt-fill:var(--color-amber-200)] [--belt-fill-hover:var(--color-amber-300)] [--belt-text:var(--color-amber-900)] [--belt-edge:var(--color-amber-800)] dark:[--belt-fill:var(--color-amber-950)] dark:[--belt-fill-hover:var(--color-amber-900)] dark:[--belt-text:var(--color-amber-200)] dark:[--belt-edge:var(--color-amber-700)]",
  },
  // 黒帯。参考プロジェクトの黒（#1c1917）がそのまま stone-900 にあたる。
  // 純黒（#000）にしないのは、このアプリの文字色（ink）と同じく黒に寄せた
  // 有彩色のほうが白いカードの上で硬くならないため。淡い側は他の級と同じ
  // 100 だと帯の黒との差が開きすぎるので 200 を使う（茶と同じ扱い）
  "dan-1": {
    bg: "bg-stone-900 dark:ring-1 dark:ring-stone-400",
    border: "border-stone-900 dark:border-stone-400",
    borderTop: "border-t-stone-900 dark:border-t-stone-400",
    tint: "bg-stone-200 dark:bg-stone-900",
    tintText: "text-stone-900 dark:text-stone-100",
    buttonVars:
      "[--belt-fill:var(--color-stone-200)] [--belt-fill-hover:var(--color-stone-300)] [--belt-text:var(--color-stone-900)] [--belt-edge:var(--color-stone-900)] dark:[--belt-fill:var(--color-stone-900)] dark:[--belt-fill-hover:var(--color-stone-800)] dark:[--belt-text:var(--color-stone-100)] dark:[--belt-edge:var(--color-stone-400)]",
  },
};

/**
 * 段級位を持たない状態（無級）の帯色。
 *
 * 参考プロジェクトの白帯にあたる。白は白背景のカード上で消えるため、
 * 「色が付いていない」ことが読み取れる淡いグレーに置き換えている。
 *
 * グレーは `surface-*` のトークンで、ダークでは値ごと反転するため、面と文字
 * （`tint` / `tintText` と `--belt-fill` / `--belt-text`）に `dark:` は要らない
 * （反転後の surface-700 は surface-100 の面に対して 8.9:1）。初段の黒と同じく、
 * 塗りと縁だけはダークのカードの地に埋もれる（塗り 1.5:1・縁 2.1:1）ので、
 * 縁を surface-400（4.9:1）に上げ、塗りには同じ色の 1px の縁を添える。
 */
const UNRANKED_BELT_CLASSES: BeltColorClasses = {
  bg: "bg-surface-200 dark:ring-1 dark:ring-surface-400",
  border: "border-surface-300 dark:border-surface-400",
  borderTop: "border-t-surface-300 dark:border-t-surface-400",
  tint: "bg-surface-100",
  tintText: "text-surface-700",
  // 塗りと枠が別の濃さなのは、淡いグレーの円を淡いグレーで縁取ると輪郭が
  // 消えるため。ボタンも同じ理由で、面（surface-100）より枠（surface-300）を
  // 濃くする
  buttonVars:
    "[--belt-fill:var(--color-surface-100)] [--belt-fill-hover:var(--color-surface-200)] [--belt-text:var(--color-surface-700)] [--belt-edge:var(--color-surface-300)] dark:[--belt-edge:var(--color-surface-400)]",
};

function classesFor(slug: RankSlug | undefined): BeltColorClasses {
  return slug === undefined ? UNRANKED_BELT_CLASSES : RANK_BELT_CLASSES[slug];
}

/**
 * 段級位のカードの上端に敷く帯の色クラス。
 * 帯上端色取得
 *
 * 段級位を掲げたカード（次にやること・道場の級・級の詳細・試験への誘導）は、
 * 他の情報カードと同じ細枠（`border-panel`）に、上端だけ帯色の線を敷く。
 * 以前は四辺を帯色の太枠で縁取っていたが、細枠に揃えた画面の中で級のカード
 * だけが重く浮いたため、帯の色は上端の 1 本に寄せた。幅（`border-t-2`）は
 * 呼び出し側が持つ。他の線と同じ 1px にすると淡い級（5級のオレンジ・
 * 2級の緑）が細枠に紛れて級の色として読めないため、ここだけ 2px にする。
 *
 * @param slug 段級位スラッグ。未取得なら undefined
 */
export function beltBorderTopClass(slug: RankSlug | undefined): string {
  return classesFor(slug).borderTop;
}

/**
 * 帯そのものの塗りのクラス。未取得（無級）なら淡いグレー。
 * 帯色取得
 *
 * @param slug 段級位スラッグ。未取得なら undefined
 */
export function beltClass(slug: RankSlug | undefined): string {
  return classesFor(slug).bg;
}

/**
 * 帯色でカードを縁取るときの枠のクラス。
 * 帯枠色取得
 *
 * 段級位そのものを主題にした面（結果ページの昇級バナー）は、このアプリ既定の
 * 枠ではなくこれで縁取る。級の名前を掲げた面が別の色の枠を着ていると、枠の色が
 * その級の色に見えてしまう（5級の面が緑枠だと緑帯に読める）。級を掲げた
 * 情報カードは細枠に上端の帯を敷く形で、{@link beltBorderTopClass} を使う。
 *
 * @param slug 段級位スラッグ。未取得なら undefined
 */
export function beltBorderClass(slug: RankSlug | undefined): string {
  return classesFor(slug).border;
}

/**
 * 帯色でカードの面を染めるときの、塗りと文字色のクラス。
 * 帯淡色取得
 *
 * 段級位そのものを主題にした面（結果ページの昇級バナー）は、このアプリ既定の
 * 補助面（`bg-brand-subtle` + `text-brand-subtle-foreground`）ではなくこれで塗る。枠と
 * 同じ理由で、級を掲げた面が別の色を着ていると、その色がその級の色に見えて
 * しまう（5級の昇級を緑の面で祝うと緑帯に読める）。
 *
 * 塗りと文字を 1 度に返すのは、この 2 つが必ず対で使われるため — 面だけ帯色に
 * して文字を緑のまま置くと、オレンジの上に緑の見出しが載る。
 *
 * @param slug 段級位スラッグ。未取得なら undefined
 */
export function beltTintClasses(slug: RankSlug | undefined): string {
  const { tint, tintText } = classesFor(slug);
  return `${tint} ${tintText}`;
}

/**
 * 帯の上に載せるアイコン・文字の色クラス。
 * 帯前景色
 *
 * 色付きの帯には白を載せる。無級の淡いグレーの上では白が読めないため、
 * グレーの文字色に切り替える。
 */
export function beltForegroundClass(slug: RankSlug | undefined): string {
  return slug === undefined ? "text-surface-500" : "text-white";
}

/**
 * 帯色のボタン（`buttonClasses({ variant: "belt" })`）に渡す CSS 変数のクラス。
 * 帯ボタン色
 *
 * ボタン自身の `className` に添えて使う。色・枠・影を上書きするクラスでは
 * なく変数の定義だけなので、「className で色を上書きしない」という約束は
 * 破っていない — 何をどう塗るかは `belt` variant が持ったままになる。
 *
 * @param slug 段級位スラッグ。未取得なら undefined
 */
export function beltButtonVarsClass(slug: RankSlug | undefined): string {
  return classesFor(slug).buttonVars;
}
