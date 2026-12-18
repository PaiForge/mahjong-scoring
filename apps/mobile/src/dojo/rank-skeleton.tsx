import { StyleSheet, View } from "react-native";

import { SkeletonBlock, SkeletonText } from "../components/skeleton";
import { radius } from "../lib/theme";
import { themed } from "../lib/use-theme";

/** 進み具合の段の数（学ぶ・練習する・試験） */
const STAGE_COUNT = 3;

/**
 * 級の見出し（`RankHeading`）の読み込み中の形
 * 級見出しスケルトン
 *
 * 行の高さは帯のバッジ（`BeltBadge` の md。48pt）が決める — 見出しの文字は
 * 2 行に折り返してもバッジより低いので、どの級の見出しとも同じ高さになる。
 * `SkeletonGroup` の中に置く（明滅と読み上げは入れ物が持つ）。
 */
export function RankHeadingSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.heading}>
      <SkeletonBlock style={styles.badge} />
      <View style={styles.headingLines}>
        <SkeletonText fontSize={16} fontWeight="700" width="80%" />
        <SkeletonText fontSize={16} fontWeight="700" width="45%" />
      </View>
    </View>
  );
}

/**
 * 進み具合の段の行（`RankStageProgress`）の読み込み中の形
 * 段の行スケルトン
 *
 * 枠・列の区切り・余白・段の名前（12pt）と値（14pt）の文字を本物と同じにし、
 * 高さをそろえる。`SkeletonGroup` の中に置く。
 */
export function RankStagesSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.stages}>
      {Array.from({ length: STAGE_COUNT }, (_, index) => (
        <View key={index} style={[styles.stage, index > 0 && styles.divided]}>
          <SkeletonText fontSize={12} fontWeight="700" width="50%" />
          <SkeletonText fontSize={14} fontWeight="700" width="35%" />
        </View>
      ))}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    heading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    // BeltBadge の md と同じ直径
    badge: {
      width: 48,
      height: 48,
      borderRadius: 24,
    },
    headingLines: {
      flex: 1,
      gap: 4,
    },
    stages: {
      flexDirection: "row",
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    stage: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      gap: 2,
      paddingHorizontal: 4,
      paddingVertical: 8,
    },
    divided: {
      borderLeftWidth: 1,
      borderLeftColor: colors.panel,
    },
  }),
);
