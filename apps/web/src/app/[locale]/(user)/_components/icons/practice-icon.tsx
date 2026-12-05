import {
  PRACTICE_ICON_DASH,
  PRACTICE_ICONS,
} from "@mahjong-scoring/features/practice/practice-icon";
import type { PracticeIconShape } from "@mahjong-scoring/features/practice/practice-icon";
import type { PracticeMenuType } from "@mahjong-scoring/features/practice-menu-types";

import { BeltIcon } from "./belt-icon";
import { OutlineIcon } from "./outline-icon";

interface PracticeIconProps {
  readonly menuType: PracticeMenuType;
  /** 大きさと色（`text-*`）。色は `currentColor` で図形に渡る */
  readonly className?: string;
}

function Shape({ shape }: { readonly shape: PracticeIconShape }) {
  switch (shape.type) {
    case "rect":
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          strokeDasharray={shape.dashed ? PRACTICE_ICON_DASH : undefined}
          fill={shape.filled ? "currentColor" : undefined}
          stroke={shape.filled ? "none" : undefined}
        />
      );
    case "dot":
      return (
        <circle
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill="currentColor"
          stroke="none"
        />
      );
    case "path":
      return <path d={shape.d} />;
  }
}

/**
 * 練習アイコン
 *
 * 図形は web とアプリで共有する `PRACTICE_ICONS`（`@mahjong-scoring/features`）。
 * 練習の名前は隣の文字が持つので、アイコン自身は名前を持たない。
 */
export function PracticeIcon({
  menuType,
  className = "size-5",
}: PracticeIconProps) {
  const icon = PRACTICE_ICONS[menuType];
  if (icon.kind === "belt") return <BeltIcon className={className} />;
  return (
    <OutlineIcon className={className}>
      {icon.shapes.map((shape, index) => (
        // 図形の並びは固定のデータなので添字をキーにしてよい
        <Shape key={index} shape={shape} />
      ))}
    </OutlineIcon>
  );
}
