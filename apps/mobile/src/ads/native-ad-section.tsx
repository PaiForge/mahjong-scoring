import type { NativeAdView } from "@mahjong-scoring/features/ads/native-ad";

import { LinkRowList } from "../components/link-row";
import { NativeAdRow } from "./native-ad-row";

/**
 * 枠なしの 1 行で単独に置くネイティブ広告。出す広告が無ければ何も描かない
 * 広告行の節
 *
 * 周りに行リンクの一覧が無い場所（設定の後ろ・レッスンの末尾など）に置く。
 * 一覧の 1 行として混ぜるときは {@link NativeAdRow} を一覧の中に直接置く。
 */
export function NativeAdSection({
  creative,
}: {
  readonly creative: NativeAdView | undefined;
}) {
  if (creative === undefined) return undefined;
  return (
    <LinkRowList inset>
      <NativeAdRow creative={creative} />
    </LinkRowList>
  );
}
