import { useContext } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  PracticeEntryCollector,
  type PracticeEntryList,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceTopicKey,
  practiceTopicLabel,
  type PracticeTopic,
} from "@mahjong-scoring/features/practice/yaku-practice";
import { MYPAGE_PLAN_PATH } from "@mahjong-scoring/features/routes";

import { ChevronRightIcon } from "../../../components/icons/icons";
import { TextLink } from "../../../components/text-link";
import { useRuleSettingsStore } from "../../../hooks/use-rule-settings-store";
import { SITE_URL } from "../../../lib/app-site-url";
import { borderWidth, radius } from "../../../lib/theme";
import { themed, useColors } from "../../../lib/use-theme";
import {
  practiceQuotaSource,
  refreshAgariQuota,
} from "../../quota/use-practice-quota";
import { recordYakuAnswer } from "../yaku-answer-record";
import { LaunchContext } from "./yaku-practice-host";

/**
 * 答え合わせの内訳の下に、題材ごとの練習の入口を 1 行ずつ並べる（web の `PracticeEntryRows`）
 * 練習入口の行
 *
 * 主役は上の内訳と、下端の「次の問題へ」。入口は関心のある人だけが選ぶ寄り道なので、
 * 塗りのボタンにも見出し付きの囲みにもせず、内訳の表（`DetailTable`）の押せる行と
 * 同じ、右端の矢印で示す行にする。無料枠の残りと、使い切り・取得の失敗の断りは、
 * 題材の数によらず行の下に 1 回だけ出す。
 *
 * 練習を始めること自体が目的の場所（苦手な役のページ・レッスンの末尾）と、役一覧の
 * 中では、ボタンの入口（`YakuPracticeSheet`）を使う。
 */
export function PracticeEntryRows({
  topics,
}: {
  readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
}) {
  const launch = useContext(LaunchContext);
  return (
    <PracticeEntryCollector
      topics={topics}
      ports={{
        launch,
        site: SITE_URL,
        getRules: useRuleSettingsStore.getState,
        source: practiceQuotaSource,
        refresh: refreshAgariQuota,
        onYakuAnswered: recordYakuAnswer,
      }}
    >
      {(list) => list && <Rows list={list} />}
    </PracticeEntryCollector>
  );
}

function Rows({ list }: { readonly list: PracticeEntryList }) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("reference.yaku.practice");
  const tYaku = useTranslations("yakuNames");
  const router = useRouter();
  const { rows, busy, remaining, notice } = list;
  return (
    <View style={styles.root}>
      {rows.map(({ topic, count, begin }) => (
        <View key={practiceTopicKey(topic)} style={styles.divider}>
          <Pressable
            onPress={begin}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            testID={`practice-entry-${practiceTopicKey(topic)}`}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
              busy && styles.busy,
            ]}
          >
            <Text style={styles.label}>
              {t("rows.start", {
                name: practiceTopicLabel(topic, t, tYaku),
                count,
              })}
            </Text>
            <ChevronRightIcon size={16} color={colors.surface400} />
          </Pressable>
        </View>
      ))}
      {remaining !== undefined && (
        <View style={styles.divider}>
          <Text style={styles.remaining}>
            {t("rows.remaining", { count: remaining })}
          </Text>
        </View>
      )}
      {notice && (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            {notice.kind === "exhausted" ? t("exhausted") : t("rows.failed")}
          </Text>
          {notice.kind === "exhausted" ? (
            <TextLink
              onPress={() =>
                router.push(notice.signedIn ? MYPAGE_PLAN_PATH : "/sign-in")
              }
            >
              {notice.signedIn ? t("plan") : t("login")}
            </TextLink>
          ) : (
            <TextLink onPress={notice.retry}>{t("rows.retry")}</TextLink>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: { marginTop: 12 },
    divider: {
      borderTopWidth: borderWidth.panel,
      borderTopColor: colors.surface200,
    },
    // 押したときの地は左右へはみ出させ、文字の左端は内訳の表とそろえる
    row: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: -8,
      paddingHorizontal: 8,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    pressed: { backgroundColor: colors.surface100 },
    busy: { opacity: 0.6 },
    label: { flex: 1, fontSize: 15, color: colors.surface700 },
    remaining: {
      paddingTop: 6,
      textAlign: "right",
      fontSize: 13,
      color: colors.surface500,
    },
    notice: {
      minHeight: 44,
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: 12,
    },
    noticeText: { flexShrink: 1, fontSize: 15, color: colors.surface700 },
  }),
);
