import { OutlineIcon } from "./outline-icon";

interface ChevronDownIconProps {
  readonly className?: string;
}

/**
 * 下矢印アイコン
 * 下シェブロンアイコン
 *
 * 押すとその場で下に開く行の右端に置く（開いている間は置く側が上向きに回す）。
 */
export function ChevronDownIcon({
  className = "size-4",
}: ChevronDownIconProps) {
  return (
    <OutlineIcon className={className}>
      <path d="M6 9l6 6 6-6" />
    </OutlineIcon>
  );
}
