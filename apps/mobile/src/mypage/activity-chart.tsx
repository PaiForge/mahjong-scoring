import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  formatJstDayKeyLong,
  formatJstDayKeyMonthDay,
} from "@mahjong-scoring/features/jst";
import { isMyRecordMenuType } from "@mahjong-scoring/features/my-record/menu-scope";
import {
  activityRecordsPeriod,
  summarizeActivity,
} from "@mahjong-scoring/features/mypage/activity-summary";
import type { MobileMypageActivityDay } from "@mahjong-scoring/features/mypage/mobile-api";
import {
  menuTypeToMessageKey,
  type PracticeMenuType,
} from "@mahjong-scoring/features/practice-menu-types";
import { myRecordPracticeHref } from "@mahjong-scoring/features/routes";

import { Divider } from "../components/divider";
import { IconTile, iconTileForegroundColor } from "../components/icon-tile";
import { ChevronRightIcon, PracticeIcon } from "../components/icons/icons";
import { useLiveRegion } from "../hooks/use-live-region";
import { panelFrameStyle } from "../lib/panel-styles";
import { radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { useAppLocale } from "../lib/use-app-locale";

const BAR_AREA_HEIGHT = 116;
const BAR_MIN_HEIGHT = 4;
/** 内訳の行の頭のアイコンの地の一辺 */
const ROW_TILE_SIZE = 28;
/** 内訳の行の右端の矢印の幅（押せない行も同じ幅を空けて経験値の列をそろえる） */
const CHEVRON_SIZE = 16;

/**
 * 経験値のアクティビティ（web のマイページのスマホ幅の棒グラフと内訳）
 * アクティビティ棒グラフ
 *
 * blindfold-chess のマイページのアクティビティと同じ形にする（OS の
 * ヘルスケア・フィットネスの要約の読み方）:
 *
 * - 見出しに常に数字を置く。棒を選んでいなければ直近 7 日の合計、選べば
 *   その日の合計。棒の上の日ごとの数字は持たない（棒の読み上げが持つ）
 * - 内訳を常に出す。棒を選んでいなければ 7 日分、選べばその日の分。
 *   以前は棒を押すまで「日付を選択すると…」の空の欄だった
 * - 同じ棒をもう一度押すと 7 日に戻る。選んだ日以外の棒は淡くする
 * - 内訳の行は頭に練習アイコンを置き、マイレコードが扱う練習（昇級試験以外）
 *   なら押すとその練習のマイレコードを開く。期間はその練習の経験値がある
 *   いちばん新しい日を含む期間（`activityRecordsPeriod`。7 日は先週に
 *   またがる）。押せない行（昇級試験・「その他」）も矢印の幅を空け、
 *   経験値の列をそろえる
 */
export function ActivityChart({
  days,
}: {
  readonly days: readonly MobileMypageActivityDay[];
}) {
  const t = useTranslations("mypage.heatmap");
  // 軸の月日・内訳の日付は JST のまま、表記をアプリの言語に合わせる
  // （日本語「10/2」「2026年10月2日」・英語「Oct 2」「October 2, 2026」）
  const locale = useAppLocale();
  const styles = useStyles();
  const [selectedDate, setSelectedDate] = useState<string | undefined>();
  // 読み直しで選んだ日が並びから外れたら（日付が変わった）7 日に戻す
  const selected = days.find((day) => day.date === selectedDate);
  const shownDays = useMemo(
    () => (selected === undefined ? days : [selected]),
    [days, selected],
  );
  const { total, breakdown } = useMemo(
    () => summarizeActivity(days, selected?.date),
    [days, selected],
  );
  const maxExp = Math.max(0, ...days.map((day) => day.exp));
  const expSuffix = t("expSuffix");
  const caption =
    selected === undefined
      ? t("lastDays", { days: days.length })
      : formatJstDayKeyLong(selected.date, locale);
  // 常に出ている表示なので、開いただけでは読ませず、日を選んで変わったときだけ読む
  const liveRegion = useLiveRegion(
    [caption, `${total} ${expSuffix}`].join("\n"),
    {
      announceOnMount: false,
    },
  );

  return (
    <View style={styles.card} testID="mypage-activity">
      <View {...liveRegion}>
        <Text style={styles.caption}>{caption}</Text>
        <Text style={styles.total} testID="mypage-activity-total">
          {total} {expSuffix}
        </Text>
      </View>

      <View
        style={styles.bars}
        accessibilityRole="list"
        accessibilityLabel={t("barChartAriaLabel")}
      >
        {days.map((day) => {
          const height =
            day.exp > 0 && maxExp > 0
              ? Math.max(
                  BAR_MIN_HEIGHT,
                  Math.round((day.exp / maxExp) * BAR_AREA_HEIGHT),
                )
              : BAR_MIN_HEIGHT;
          const isSelected = day.date === selected?.date;
          const dimmed = selected !== undefined && !isSelected;
          return (
            <Pressable
              key={day.date}
              testID={`mypage-activity-bar-${day.date}`}
              onPress={() =>
                setSelectedDate((prev) =>
                  prev === day.date ? undefined : day.date,
                )
              }
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={t("cellAriaLabel", {
                date: day.date,
                amount: day.exp,
              })}
              style={styles.column}
            >
              <View style={styles.barArea}>
                <View
                  style={[
                    styles.bar,
                    { height },
                    (day.exp === 0 || dimmed) && styles.barMuted,
                  ]}
                />
              </View>
              <Text
                style={[styles.dateLabel, isSelected && styles.dateSelected]}
                numberOfLines={1}
              >
                {formatJstDayKeyMonthDay(day.date, locale)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Divider tone="panel" />

      {breakdown.rows.length === 0 && breakdown.otherExp === 0 ? (
        <View style={styles.emptyRow}>
          <Text style={styles.muted}>
            {selected === undefined
              ? t("noActivityLastDays", { days: days.length })
              : t("noActivity")}
          </Text>
        </View>
      ) : (
        <View>
          {breakdown.rows.map(({ menuType, exp }) => (
            <BreakdownRow
              key={menuType}
              menuType={menuType}
              exp={exp}
              shownDays={shownDays}
            />
          ))}
          {breakdown.otherExp > 0 && (
            <View style={styles.row}>
              <View style={styles.tileSlot} />
              <Text style={styles.rowName} numberOfLines={1}>
                {t("otherMenuTypes")}
              </Text>
              <Text style={styles.rowExp}>
                {breakdown.otherExp} {expSuffix}
              </Text>
              <View style={styles.chevronSlot} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/**
 * 内訳の 1 行（練習アイコン・練習名・経験値）。マイレコードが扱う練習なら
 * 押すとその練習のマイレコードを開く
 *
 * @param shownDays - 内訳に数えた日々（開く期間を選ぶのに使う）
 */
function BreakdownRow({
  menuType,
  exp,
  shownDays,
}: {
  readonly menuType: PracticeMenuType;
  readonly exp: number;
  readonly shownDays: readonly MobileMypageActivityDay[];
}) {
  const t = useTranslations("mypage.heatmap");
  const tMenu = useTranslations("practice.practices");
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  // 例: practice.practices.machiFu.shortTitle
  const name = tMenu(`${menuTypeToMessageKey(menuType)}.shortTitle`);
  const amount = `${exp} ${t("expSuffix")}`;
  const content = (
    <>
      <IconTile tone="brand" size={ROW_TILE_SIZE}>
        <PracticeIcon
          menuType={menuType}
          size={18}
          color={iconTileForegroundColor("brand", colors)}
        />
      </IconTile>
      <Text style={styles.rowName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.rowExp}>{amount}</Text>
    </>
  );

  if (!isMyRecordMenuType(menuType)) {
    return (
      <View style={styles.row}>
        {content}
        <View style={styles.chevronSlot} />
      </View>
    );
  }
  return (
    <Pressable
      testID={`mypage-activity-row-${menuType}`}
      accessibilityRole="link"
      accessibilityLabel={`${name} ${amount}`}
      accessibilityHint={t("openRecordsHint")}
      // 期間は押した時点で選ぶ（日付をまたいで開いたままの画面でも正しい週にする）
      onPress={() =>
        router.push(
          myRecordPracticeHref(
            menuType,
            activityRecordsPeriod(shownDays, menuType, new Date()),
          ),
        )
      }
      style={({ pressed }) => [
        styles.row,
        styles.rowPressable,
        pressed && styles.rowPressed,
      ]}
    >
      {content}
      <ChevronRightIcon size={CHEVRON_SIZE} color={colors.surface400} />
    </Pressable>
  );
}

const useStyles = themed((colors, scheme) =>
  StyleSheet.create({
    card: {
      ...panelFrameStyle(colors),
      padding: 16,
      gap: 16,
    },
    caption: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.surface500,
    },
    total: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: "700",
      color: colors.foreground,
      fontVariant: ["tabular-nums"],
    },
    bars: {
      flexDirection: "row",
      gap: 8,
    },
    column: {
      flex: 1,
      alignItems: "center",
      gap: 4,
      // 棒は細いので、列全体で押せるようにする
      minHeight: 44,
    },
    barArea: {
      height: BAR_AREA_HEIGHT,
      width: "100%",
      justifyContent: "flex-end",
    },
    bar: {
      width: "100%",
      borderTopLeftRadius: 4,
      borderTopRightRadius: 4,
      // web のヒートマップの棒（`bg-primary-600 dark:bg-primary-500`。淡い棒は
      // `bg-surface-200 dark:bg-surface-100`）。ダークは一段明るい緑で地から浮かせる
      backgroundColor:
        scheme === "dark" ? colors.primary500 : colors.primary600,
    },
    barMuted: {
      backgroundColor:
        scheme === "dark" ? colors.surface100 : colors.surface200,
    },
    dateLabel: {
      fontSize: 12,
      color: colors.surface500,
      fontVariant: ["tabular-nums"],
    },
    dateSelected: {
      fontWeight: "700",
      color: colors.foreground,
    },
    emptyRow: {
      minHeight: 44,
      justifyContent: "center",
    },
    muted: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.surface500,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 44,
      // 押したときの地が文字の少し外まで届くよう、行を左右に広げて内側で戻す。
      // 押せない行も同じにして、両方の文字の位置をそろえる
      marginHorizontal: -8,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    rowPressable: {
      borderRadius: radius.md,
    },
    rowPressed: {
      backgroundColor: colors.surface50,
    },
    tileSlot: {
      width: ROW_TILE_SIZE,
    },
    chevronSlot: {
      width: CHEVRON_SIZE,
    },
    rowName: {
      flex: 1,
      fontSize: 15,
      fontWeight: "600",
      color: colors.foreground,
    },
    rowExp: {
      fontSize: 15,
      color: colors.surface600,
      fontVariant: ["tabular-nums"],
    },
  }),
);
