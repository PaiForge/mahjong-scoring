import { useContext } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  PracticeEntryCollector,
  type PracticeEntryList,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceContrastYaku,
  practiceTopicKey,
  practiceTopicLabel,
  type PracticeTopic,
} from "@mahjong-scoring/features/practice/yaku-practice";

import { PlayIcon } from "../../../components/icons/icons";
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
 * 答え合わせの内訳と役一覧の役の説明の下に、題材ごとの練習の入口を 1 行ずつ並べる（web の `PracticeEntryRows`）
 * 練習入口の行
 *
 * 主役は上の説明と、下端の「次の問題へ」。入口は関心のある人だけが選ぶ寄り道なので、
 * 大きなボタンにも見出し付きの囲みにもしない。
 *
 * 右端の矢印は「開いて見る」行（内訳の表 `DetailTable`・役一覧）の記号なので置かず、
 * 新しい問題を解く行だと分かるよう、主操作の色の丸に「▶」（練習・試験の開始ボタンと
 * 同じ印）を先頭に置く。行どうしの間に線を引かないのも、内訳の表の続きに見せないため。
 *
 * 無料枠の残りと使い切りをここに出さない理由は `resolvePracticeEntryList`。
 * 練習を始めること自体が目的の場所（苦手な役のページ・レッスンの末尾）では、
 * ボタンの入口（`YakuPracticeSheet`）を使う。
 *
 * @param onLaunch 盤面や案内を開く直前に呼ぶ（入口を置いたシートを閉じる）
 */
export function PracticeEntryRows({
  topics,
  onLaunch,
}: {
  readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
  readonly onLaunch?: () => void;
}) {
  const launch = useContext(LaunchContext);
  return (
    <PracticeEntryCollector
      topics={topics}
      ports={{
        launch,
        onLaunch,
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
  const { rows, busy, retry } = list;
  return (
    <View style={styles.root}>
      {rows.map(({ topic, count, begin }) => {
        const name = practiceTopicLabel(topic, t, tYaku);
        return (
          <Pressable
            key={practiceTopicKey(topic)}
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
            <View style={styles.mark}>
              <PlayIcon size={16} color={colors.actionForeground} />
            </View>
            <View style={styles.text}>
              <Text style={styles.label}>
                {t("rows.start", { name, count })}
              </Text>
              {/* 付く手だけが出ると思って解くと、付かない手を見落とす。始める前に断る */}
              {practiceContrastYaku(topic) && (
                <Text style={styles.note}>{t("mixed", { name })}</Text>
              )}
            </View>
          </Pressable>
        );
      })}
      {retry && (
        <View style={styles.failed}>
          <Text style={styles.failedText}>{t("rows.failed")}</Text>
          <TextLink onPress={retry}>{t("rows.retry")}</TextLink>
        </View>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      marginTop: 12,
      paddingTop: 4,
      borderTopWidth: borderWidth.panel,
      borderTopColor: colors.surface200,
    },
    // 押したときの地は左右へはみ出させ、印の左端は内訳の表とそろえる
    row: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: -8,
      paddingHorizontal: 8,
      paddingVertical: 10,
      borderRadius: radius.md,
    },
    pressed: { backgroundColor: colors.surface100 },
    busy: { opacity: 0.6 },
    mark: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.action,
    },
    text: { flex: 1, gap: 2 },
    label: { fontSize: 15, color: colors.surface700 },
    note: { fontSize: 13, color: colors.surface500 },
    failed: {
      minHeight: 44,
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: 12,
    },
    failedText: { flexShrink: 1, fontSize: 13, color: colors.surface700 },
  }),
);
