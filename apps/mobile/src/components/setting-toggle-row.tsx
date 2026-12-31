import { Children, Fragment, useEffect, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import type { PreferenceAnchor } from "@mahjong-scoring/features/settings/preference-anchors";

import { usePreferenceAnchor } from "../preferences/preference-anchor";
import { useAppLocale } from "../lib/use-app-locale";

import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";
import { Chip } from "./chip";
import { ChevronRightIcon, LockClosedIcon } from "./icons/icons";
import { ToggleGroup, type ToggleOption } from "./toggle-group";

/**
 * 設定項目を並べるカード（web の `SettingsCard`）
 *
 * 細枠のカード（面は `card`）に項目を縦に積み、項目の間を淡い実線で区切る。
 * 押せる面ではないので影は持たない。
 */
export function SettingsCard({ children }: { readonly children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <SettingRows>{children}</SettingRows>
    </View>
  );
}

/**
 * 設定項目を淡い実線で区切って縦に積む（{@link SettingsCard} の中身）
 *
 * 枠を別に持つカード（見出し帯付きの `SettingCard`）の中にトグル行を並べるときに使う。
 * `false` の子は数えない。
 */
export function SettingRows({ children }: { readonly children: ReactNode }) {
  const styles = useStyles();
  const rows = Children.toArray(children);
  return rows.map((child, i) => (
    <Fragment key={i}>
      {i > 0 && <View style={styles.divider} />}
      {child}
    </Fragment>
  ));
}

/**
 * 親のトグルの細目をまとめる囲み（web の `SettingToggleGroup`）
 * 設定の細目
 *
 * 親の行の直下に置き、淡い地と左の縦線で「上の行に付いている」ことを示す。
 * {@link SettingRows} の中では親の行との間に区切り線が入るため、親の行と
 * 一緒に 1 つの子として渡す（`<View>` で包む）。中の行は `nested` にする。
 */
export function SettingToggleGroup({
  children,
}: {
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <View style={styles.groupRail}>{children}</View>
    </View>
  );
}

/** トラックの幅・高さとつまみの大きさ（web の `h-6 w-11` / `h-5 w-5`） */
const TRACK_WIDTH = 44;
const TRACK_HEIGHT = 24;
const THUMB_SIZE = 20;
const THUMB_INSET = 2;
const THUMB_TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_INSET * 2;

interface SettingToggleRowProps {
  readonly title: string;
  /** 補足説明。辞書の改行はつないでスマホの幅で折り返す（{@link joinDescriptionLines}） */
  readonly description?: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  /** 見出しの右隣に添える操作（補足を開く「?」等。web の `onInfoClick`） */
  readonly titleAction?: ReactNode;
  /**
   * 切り替えを受け付けない（サーバーへ保存している間など）。見た目は変えず、
   * 押しても何もしない。読み上げには無効と伝える
   */
  readonly disabled?: boolean;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
  /**
   * 上の行の細目として描く（{@link SettingToggleGroup} の中に置く）。
   * 余白を詰め、文字を一段小さく淡くする
   */
  readonly nested?: boolean;
  /**
   * 設定画面の項目（web の要素の id）。`/preferences?item=` で指されたら
   * その行まで送り、淡緑の地で示す（`PreferenceAnchorProvider`）
   */
  readonly anchor?: PreferenceAnchor;
}

/**
 * 辞書の補足説明の改行を、その言語の語のつなぎ方で 1 段落にする
 *
 * 辞書の説明文は web の広い幅で読みやすいよう文の切れ目に改行を持つ
 * （web はその改行をそのまま描くので、辞書は変えない）。スマホの幅では
 * その改行の直前でも折り返しが起き、「き、」のような 1〜2 文字の行が
 * できるので、改行をつないで幅なりに折り返す。
 *
 * つなぎ方は言語に依る:
 * - 日本語は語間に空白が要らないので、改行を取り除くだけ（空文字でつなぐ）。
 *   改行の前後の文字には触れない（移行前と同じ出力を保つ）
 * - 英語は語の切れ目が空白なので、改行を 1 つの空白に置き換える。空文字で
 *   つなぐと "(a double wind)is scored" のように前後の語がくっつく。改行の
 *   前後に既に空白があっても二重にしない（`\s*\n\s*` を 1 つの空白にする）
 *
 * 言語を引数で受ける純粋な形にしておき、行の部品は `useAppLocale()` の値を渡す。
 */
export function joinDescriptionLines(
  description: string,
  locale: SupportedLocale,
): string {
  switch (locale) {
    case "ja":
      return description.replace(/\n/g, "");
    case "en":
      return description.replace(/\s*\n\s*/g, " ");
  }
}

/**
 * 設定トグル行（web の `SettingToggleRow`）
 *
 * 見出し・説明とスイッチを並べた 1 項目。スイッチは web と同じ形に描く:
 * オンでトラックが緑、つまみは白の丸に影（つまみは押せる面の一部なので影を持つ）。
 * OS 標準の `Switch` は iOS と Android で形も色も違うため使わない。
 * 行全体を押すと切り替わる（web の `<label>` と同じ当たり判定）。
 */
export function SettingToggleRow({
  title,
  description,
  checked,
  onChange,
  titleAction,
  disabled = false,
  testID,
  nested = false,
  anchor,
}: SettingToggleRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const anchorTarget = usePreferenceAnchor(anchor);
  const locale = useAppLocale();
  // 描画の間ずっと同じ値を使う（ref ではなく state の初期化で 1 度だけ作る）
  const [position] = useState(() => new Animated.Value(checked ? 1 : 0));

  useEffect(() => {
    Animated.timing(position, {
      toValue: checked ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [checked, position]);

  // 溝の色は描画ごとに作り直すので、外観が変わっても次の描画で追従する。
  // つまみの白と影は物の色なので外観で変えない
  const trackColor = position.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surface200, colors.action],
  });
  const translateX = position.interpolate({
    inputRange: [0, 1],
    outputRange: [0, THUMB_TRAVEL],
  });

  return (
    <Pressable
      onPress={() => onChange(!checked)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked, disabled }}
      testID={testID}
      ref={anchorTarget?.ref}
      onLayout={anchorTarget?.onLayout}
      style={[
        styles.row,
        nested && styles.nestedRow,
        anchorTarget !== undefined && styles.targeted,
      ]}
    >
      <View style={styles.body}>
        {titleAction === undefined ? (
          <Text style={[styles.title, nested && styles.nestedTitle]}>
            {title}
          </Text>
        ) : (
          <View style={styles.titleRow}>
            <Text style={[styles.title, nested && styles.nestedTitle]}>
              {title}
            </Text>
            {titleAction}
          </View>
        )}
        {description !== undefined && (
          <Text style={styles.description}>
            {joinDescriptionLines(description, locale)}
          </Text>
        )}
      </View>
      <Animated.View style={[styles.track, { backgroundColor: trackColor }]}>
        <Animated.View
          style={[styles.thumb, { transform: [{ translateX }] }]}
        />
      </Animated.View>
    </Pressable>
  );
}

interface SettingChoiceRowProps<T extends string> {
  readonly title: string;
  /** 見出しの右に添える操作（説明を開く「?」等） */
  readonly titleAction?: ReactNode;
  /** 補足説明。辞書の改行はつないでスマホの幅で折り返す（{@link joinDescriptionLines}） */
  readonly description?: string;
  readonly options: readonly ToggleOption<T>[];
  readonly selected: T;
  readonly onSelect: (value: T) => void;
  /** Maestro のフローで引く印。選択肢ごとに `<testID>-<値>` が付く（`ToggleGroup`） */
  readonly testID?: string;
  /**
   * 設定画面の項目（web の要素の id）。`/preferences?item=` で指されたら
   * その行まで送り、淡緑の地で示す（`PreferenceAnchorProvider`）
   */
  readonly anchor?: PreferenceAnchor;
}

/**
 * 2〜3 択の設定の行（web の外観の行 `AppearanceRow`）
 * 設定選択行
 *
 * 2 値のスイッチでは表せない設定（「システムに合わせる / ライト / ダーク」）を、
 * 見出し・説明の下に `ToggleGroup` を置いて選ばせる。選択肢の文言はスマホの幅で
 * 見出しの右に並ばないので、スイッチの位置ではなく下の段に置く。行そのものは
 * 押せる面ではない（押すのは選択肢）。
 */
export function SettingChoiceRow<T extends string>({
  title,
  titleAction,
  description,
  options,
  selected,
  onSelect,
  testID,
  anchor,
}: SettingChoiceRowProps<T>) {
  const styles = useStyles();
  const anchorTarget = usePreferenceAnchor(anchor);
  const locale = useAppLocale();
  return (
    <View
      ref={anchorTarget?.ref}
      onLayout={anchorTarget?.onLayout}
      style={[styles.choiceRow, anchorTarget !== undefined && styles.targeted]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.title}>{title}</Text>
        {titleAction}
      </View>
      {description !== undefined && (
        <Text style={styles.description}>
          {joinDescriptionLines(description, locale)}
        </Text>
      )}
      <View style={styles.choices}>
        <ToggleGroup
          groups={[options]}
          selected={selected}
          onSelect={onSelect}
          accessibilityLabel={title}
          testID={testID}
        />
      </View>
    </View>
  );
}

interface SettingLinkRowProps {
  readonly onPress: () => void;
  readonly title: string;
  /** 補足説明。辞書の改行はつないでスマホの幅で折り返す（{@link joinDescriptionLines}） */
  readonly description?: string;
  /**
   * 設定画面の項目（web の要素の id）。`/preferences?item=` で指されたら
   * その行まで送り、淡緑の地で示す（`PreferenceAnchorProvider`）
   */
  readonly anchor?: PreferenceAnchor;
}

/**
 * 設定リンク行（web の `SettingLinkRow`）
 *
 * その場で切り替えるには大きすぎる設定（並べ替えなど）を専用画面へ逃がす。
 * 行の形は {@link SettingToggleRow} と揃え、スイッチの位置に矢印が入る。
 */
export function SettingLinkRow({
  onPress,
  title,
  description,
  anchor,
}: SettingLinkRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const anchorTarget = usePreferenceAnchor(anchor);
  const locale = useAppLocale();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      ref={anchorTarget?.ref}
      onLayout={anchorTarget?.onLayout}
      style={({ pressed }) => [
        styles.row,
        anchorTarget !== undefined && styles.targeted,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.body}>
        <Text style={[styles.title, styles.linkTitle]}>{title}</Text>
        {description !== undefined && (
          <Text style={styles.description}>
            {joinDescriptionLines(description, locale)}
          </Text>
        )}
      </View>
      <ChevronRightIcon size={20} color={colors.surface400} />
    </Pressable>
  );
}

interface SettingLockedRowProps {
  readonly onPress: () => void;
  readonly title: string;
  /** 見出しの右隣のチップ（「Pro」） */
  readonly badge: string;
  /** 使える条件（「Pro プランで利用できます」） */
  readonly note: string;
  readonly testID?: string;
  /**
   * 設定画面の項目（web の要素の id）。`/preferences?item=` で指されたら
   * その行まで送り、淡緑の地で示す（`PreferenceAnchorProvider`）
   */
  readonly anchor?: PreferenceAnchor;
}

/**
 * 鍵の掛かった設定の行（web の `SettingToggle` の `locked`）
 * 設定ロック行
 *
 * まだ使えない設定（Pro の機能）を、スイッチの代わりに鍵とチップで示す。
 * 押せないスイッチは「壊れている」に見えるので、行全体を押すと使える条件を
 * 満たす画面（プラン画面・ログイン）へ移る。行の形は {@link SettingToggleRow} と
 * 揃え、スイッチの位置に鍵が入る。
 */
export function SettingLockedRow({
  onPress,
  title,
  badge,
  note,
  testID,
  anchor,
}: SettingLockedRowProps) {
  const styles = useStyles();
  const colors = useColors();
  const anchorTarget = usePreferenceAnchor(anchor);
  // 読み上げの区切りは言語に依る（日本語「、」・英語「, 」）
  const tCommon = useTranslations("common");
  const separator = tCommon("listSeparator");
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={[title, badge, note].join(separator)}
      testID={testID}
      ref={anchorTarget?.ref}
      onLayout={anchorTarget?.onLayout}
      style={({ pressed }) => [
        styles.row,
        anchorTarget !== undefined && styles.targeted,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          <Chip tone="amber">{badge}</Chip>
        </View>
        <Text style={styles.description}>{note}</Text>
      </View>
      <LockClosedIcon size={20} color={colors.surface400} />
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: panelFrameStyle(colors),
    divider: {
      height: 1,
      backgroundColor: colors.surface100,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    choiceRow: {
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    // 溝は選択肢の文言の幅に詰め、行の左端に揃える
    choices: {
      marginTop: 12,
      flexDirection: "row",
    },
    nestedRow: {
      paddingLeft: 16,
      paddingVertical: 12,
    },
    nestedTitle: {
      fontSize: 14,
      color: colors.surface600,
    },
    group: {
      backgroundColor: colors.surface50,
      paddingBottom: 8,
    },
    groupRail: {
      marginLeft: 24,
      borderLeftWidth: 2,
      borderLeftColor: colors.surface200,
    },
    pressed: {
      backgroundColor: colors.surface50,
    },
    // web の `target:bg-brand-subtle`。リンクで指された項目を着地後も示す
    targeted: {
      backgroundColor: colors.brandSubtle,
    },
    body: {
      flex: 1,
      paddingRight: 16,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    title: {
      fontSize: 15,
      fontWeight: "500",
      color: colors.surface900,
    },
    linkTitle: {
      fontWeight: "600",
    },
    description: {
      marginTop: 4,
      fontSize: 13,
      lineHeight: 19,
      color: colors.surface500,
    },
    track: {
      width: TRACK_WIDTH,
      height: TRACK_HEIGHT,
      borderRadius: TRACK_HEIGHT / 2,
      padding: THUMB_INSET,
      flexShrink: 0,
    },
    thumb: {
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      borderRadius: THUMB_SIZE / 2,
      backgroundColor: colors.white,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.15,
      shadowRadius: 2,
      elevation: 2,
    },
  }),
);
