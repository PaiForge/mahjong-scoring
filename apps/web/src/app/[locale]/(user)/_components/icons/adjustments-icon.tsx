import { OutlineIcon } from "./outline-icon";

interface AdjustmentsIconProps {
  readonly className?: string;
}

/**
 * 調整（横 3 本のスライダー）アイコン
 * 調整アイコン
 *
 * 練習の解答中に「回答する項目」を切り替えるボタンの記号。歯車
 * （`SettingsIcon`）は設定ページ（マイページ）の記号で、押すと設定ページへ
 * 移ると読めるので使わない — こちらはその場で開く面で、ページを離れない。
 */
export function AdjustmentsIcon({
  className = "size-5",
}: AdjustmentsIconProps) {
  return (
    <OutlineIcon className={className}>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </OutlineIcon>
  );
}
