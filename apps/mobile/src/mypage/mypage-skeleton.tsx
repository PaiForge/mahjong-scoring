import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";

import { IAP_AVAILABLE } from "../billing/iap-availability";
import { Divider } from "../components/divider";
import { SectionTitle } from "../components/section-title";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { panelFrameStyle } from "../lib/panel-styles";
import { radius } from "../lib/theme";
import { themed } from "../lib/use-theme";

/** `ProfileHeading` のアバターの直径 */
const AVATAR_SIZE = 64;
/** `ActivityChart` の棒の列の数（直近 7 日）と棒の面の高さ */
const ACTIVITY_DAYS = 7;
const BAR_AREA_HEIGHT = 116;

/**
 * マイページの中身の読み込み中の形
 * マイページスケルトン
 *
 * ログインの状態・アカウント・マイページを読み終えるまで、中身（`MypageBody`
 * の見出し・アクティビティ・各機能の行）と同じ高さの形を出す。回るアイコンの
 * ままだと、読み終えた瞬間に 400pt を超える中身が現れて、下のアカウントの行・
 * 言語の行・「その他」を押し下げる。ゲート（`MypageGate`）の待ちと画面の読み
 * 込みの両方でこれを出し、回るアイコン → スケルトン → 中身と 2 回変わらない
 * ようにする。
 *
 * 寸法は本物の部品の値を写す（それぞれの styles の名前をコメントに残す）。
 * 折り返しうる文（行の説明・内訳の案内）は本物の文を見えない色で置き、
 * 端末の幅と言語で折り返しても同じ高さになるようにする。
 *
 * 本物と高さが変わりうるもの: 段級位のピルは取得済みの級がある人の形で出す
 * （級の無い人は読み終えると 20pt ほど縮む）。未読の通知がある人は通知の行が
 * 見出しの直下へ移る。どちらも読み終えるまで分からない。
 */
export function MypageSkeleton() {
  const t = useTranslations("mypage");
  return (
    <SkeletonGroup style={styles.content} testID="mypage-loading">
      <ProfileHeadingSkeleton />
      <View style={styles.section}>
        <SectionTitle>{t("activityTitle")}</SectionTitle>
        <ActivityChartSkeleton />
      </View>
      <LinkRowsSkeleton
        rows={[
          t("cards.challenges.summary"),
          t("cards.ranks.summary"),
          ...(IAP_AVAILABLE
            ? [t("cards.plan.summary"), t("cards.notifications.summary")]
            : [t("cards.notifications.summaryAnnouncementsOnly")]),
        ]}
      />
    </SkeletonGroup>
  );
}

/**
 * マイページのアカウントと設定の行の読み込み中の形
 * アカウント行スケルトン
 *
 * ログインの状態を読み終えるまで、ログイン中の形（アカウント・設定の 2 行）を
 * 出す。何も出さないと、読み終えた瞬間に 2 行が現れて言語の行と「その他」を
 * 押し下げる。ゲストだった場合は消える（ゲストには行が無い）。
 */
export function AccountEntriesSkeleton() {
  return (
    <SkeletonGroup testID="mypage-account-entries-loading">
      <LinkRowsSkeleton rows={[undefined, undefined]} />
    </SkeletonGroup>
  );
}

/** `ProfileHeading`（アバター・名前・@ユーザー名・段級位のピル） */
function ProfileHeadingSkeleton() {
  const { frame } = useFrameStyles();
  return (
    <View style={[frame, styles.headingCard]}>
      <SkeletonBlock style={styles.avatar} />
      <View style={styles.headingTexts}>
        <SkeletonText
          fontSize={18}
          lineHeight={26}
          fontWeight="700"
          width="55%"
        />
        <SkeletonText fontSize={15} lineHeight={22} width="40%" />
        <View style={styles.rank}>
          <SkeletonBlock style={styles.pill}>
            <SkeletonText fontSize={12} fontWeight="700" width={0} />
          </SkeletonBlock>
        </View>
      </View>
    </View>
  );
}

/**
 * `ActivityChart`（見出しの合計・7 日の棒・内訳）。内訳は 1 行分（内訳の無い
 * 週の案内の行と同じ高さ）を置く
 */
function ActivityChartSkeleton() {
  const { frame } = useFrameStyles();
  return (
    <View style={[frame, styles.chart]}>
      <View>
        <SkeletonText fontSize={13} lineHeight={18} width="30%" />
        <SkeletonText
          fontSize={28}
          lineHeight={34}
          fontWeight="700"
          width="40%"
        />
      </View>
      <View style={styles.bars}>
        {Array.from({ length: ACTIVITY_DAYS }, (_, index) => (
          <View key={index} style={styles.column}>
            <SkeletonBlock style={styles.bar} />
            <SkeletonText fontSize={12} width="70%" />
          </View>
        ))}
      </View>
      <Divider tone="panel" />
      <View style={styles.breakdownRow}>
        <SkeletonBlock style={styles.breakdownTile} />
        <SkeletonText fontSize={15} fontWeight="600" width="50%" />
      </View>
    </View>
  );
}

/**
 * `LinkRowList` の枠に並ぶ `LinkRow`（左の記号・題名・説明・右の矢印）
 *
 * @param rows - 行ごとの説明の文（説明の無い行は undefined）。見えない色で置き、
 *   折り返したときの高さを本物とそろえる
 */
function LinkRowsSkeleton({
  rows,
}: {
  readonly rows: readonly (string | undefined)[];
}) {
  const { frame } = useFrameStyles();
  return (
    <View style={frame}>
      {rows.map((description, index) => (
        <View key={index}>
          {index > 0 && <Divider tone="row" />}
          <View style={styles.row}>
            <View style={styles.side}>
              <SkeletonBlock style={styles.icon} />
            </View>
            <View style={styles.rowBody}>
              <SkeletonText fontSize={15} fontWeight="600" width="45%" />
              {description !== undefined && (
                <SkeletonBlock style={styles.descriptionBlock}>
                  <Text style={[styles.description, styles.hidden]}>
                    {description}
                  </Text>
                </SkeletonBlock>
              )}
            </View>
            <View style={styles.side}>
              <View style={styles.chevron} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** 本物のカードと同じ枠（外観ごと） */
const useFrameStyles = themed((colors) =>
  StyleSheet.create({ frame: panelFrameStyle(colors) }),
);

const styles = StyleSheet.create({
  // MypageGate の content と同じ間隔
  content: {
    gap: 32,
  },
  // マイページの画面の section と同じ間隔
  section: {
    gap: 16,
  },
  // ProfileHeading の card / texts / rank
  headingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
  },
  headingTexts: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rank: {
    flexDirection: "row",
    marginTop: 6,
  },
  // BeltPill の pill（帯アイコン 14pt と 12pt の太字の級名）
  pill: {
    flexDirection: "row",
    alignItems: "center",
    width: 64,
    minHeight: 14,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  // ActivityChart の card / bars / column / barArea / row
  chart: {
    padding: 16,
    gap: 16,
  },
  bars: {
    flexDirection: "row",
    gap: 8,
  },
  column: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    minHeight: 44,
  },
  bar: {
    width: "100%",
    height: BAR_AREA_HEIGHT,
    borderRadius: 4,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    paddingVertical: 6,
  },
  breakdownTile: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
  },
  // LinkRow の row + rowFramed / side / body / description
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  side: {
    minHeight: 20,
    justifyContent: "center",
  },
  // 行の左の記号の地（IconTile の 32pt）と右の矢印（18pt）
  icon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
  },
  chevron: {
    width: 18,
    height: 18,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  descriptionBlock: {
    marginTop: 2,
    borderRadius: radius.sm,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
  },
  hidden: {
    color: "transparent",
  },
});
