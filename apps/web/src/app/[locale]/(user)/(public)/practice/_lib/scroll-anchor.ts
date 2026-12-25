/**
 * 練習セッション（play / training）のスクロール先アンカー。
 * 練習スクロールアンカー
 *
 * `ContentContainer` の `id` に付与する。開いた直後にここへ送るのは
 * `useScrollToElement`（マウント時の layout effect）で、説明ページ・結果ページ
 * からの遷移リンクに付けるハッシュ（`#practice-session`）は、Next の遷移時の
 * スクロールが同じ要素へ向くようにする補助。
 */
export const PRACTICE_SCROLL_ANCHOR_ID = "practice-session";

/**
 * 解説から始める 3 問の練習（`YakuPracticeHost`）のスクロール先アンカー。
 * 3 問練習アンカー
 *
 * 元の盤面は隠したままページに残り、{@link PRACTICE_SCROLL_ANCHOR_ID} を持ち続ける。
 * 同じ id を使うと、隠れている元の盤面のほうが見つかってスクロールしない。
 */
export const TOPIC_PRACTICE_SCROLL_ANCHOR_ID = "topic-practice-session";

/** ナビゲーション URL に付与するハッシュ（例: `/practice/jantou-fu/play#practice-session`） */
export const PRACTICE_SCROLL_HASH = `#${PRACTICE_SCROLL_ANCHOR_ID}`;

/**
 * 説明ページの出題設定セクションのアンカー。
 * 出題設定アンカー
 *
 * 結果ページの「設定を変更する」から説明ページの設定セクションへ直接送るために
 * 使う。設定を持つ練習（レジストリの `hasSetup`）の説明ページが `id` に付ける。
 */
export const PRACTICE_SETUP_ANCHOR_ID = "practice-setup";

/** ナビゲーション URL に付与するハッシュ（例: `/practice/score-table#practice-setup`） */
export const PRACTICE_SETUP_HASH = `#${PRACTICE_SETUP_ANCHOR_ID}`;

/**
 * 練習セッションの先頭（{@link PRACTICE_SCROLL_ANCHOR_ID}）へスクロールする。
 * 練習先頭へ戻す
 *
 * 回答・開示・次へ進むのボタンは盤面下端やフッターにあるため、押した位置の
 * まま止まると、盤面上部に出る正誤表示も続けて差し替わる次の問題も画面外に
 * 残る。手牌符・和了形の点数計算のように縦に長い練習で顕著なので、表示が
 * 切り替わる操作のたびにマウント時（`useScrollToElement`）と同じ位置へ戻す。
 */
export function scrollToPracticeAnchor(): void {
  scrollToAnchor(PRACTICE_SCROLL_ANCHOR_ID);
}

/**
 * 指定 id の要素をビューポート先頭へ滑らかにスクロールする。
 * アンカーへ滑らかに戻す
 *
 * 操作の続きとして動くので、どこへ運ばれたのかが分かるよう滑らかに
 * スクロールする。動きを減らす設定の環境では即時に切り替える。
 *
 * 開始を次フレームまで遅らせるのは、呼び出し元がクリックハンドラだからで、
 * その場で始めた smooth スクロールは直後の React のコミットに打ち消される。
 * 回答すると押したボタン自身が `disabled` になり、ブラウザはフォーカスを外す。
 * React はコミット中（flushMutationEffects）にそのボタンへフォーカスを戻し、
 * この `focus()` は既定でフォーカス先を画面内へスクロールするため、進行中の
 * スクロールアニメーションが中断されて押した位置に留まる。コミットは
 * クリックイベントと同じタスクで同期的に終わるので、次フレームまで待てば
 * フォーカス復元より後に始められる。
 *
 * @param elementId スクロール先要素の id
 */
export function scrollToAnchor(elementId: string): void {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  requestAnimationFrame(() => {
    document.getElementById(elementId)?.scrollIntoView({
      behavior: prefersReducedMotion ? "instant" : "smooth",
      block: "start",
    });
  });
}
