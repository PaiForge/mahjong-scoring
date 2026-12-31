import { OutlineIcon } from "./outline-icon";

interface ShareIconProps {
  readonly className?: string;
}

/** 共有アイコン（箱から上へ出る矢印。アプリの SF Symbols の共有と同じ形） */
export function ShareIcon({ className = "size-5" }: ShareIconProps) {
  return (
    <OutlineIcon className={className}>
      <path d="M12 15V3" />
      <path d="m8 7 4-4 4 4" />
      <path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
    </OutlineIcon>
  );
}
