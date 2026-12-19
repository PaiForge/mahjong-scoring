import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { formatJstDateTimeWithZone } from "@mahjong-scoring/features/jst";
import { notificationHref } from "@mahjong-scoring/features/notifications/link";
import {
  buildNotificationDetail,
  buildNotificationMessage,
  type NotificationDetail,
} from "@mahjong-scoring/features/notifications/message";
import type { MobileNotification } from "@mahjong-scoring/features/notifications/mobile-api";
import {
  notificationAppearance,
  type NotificationAppearance,
} from "@mahjong-scoring/features/notifications/types";

import {
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CloseIcon,
  GiftIcon,
} from "../components/icons/icons";
import { LinkRow } from "../components/link-row";
import { TextLink } from "../components/text-link";
import { useOpenFromModal } from "../hooks/use-open-from-modal";
import { themed, useColors } from "../lib/use-theme";
import { useAppLocale } from "../lib/use-app-locale";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * 通知 1 行（web の `NotificationItem`）
 * 通知行
 *
 * `LinkRowList` の中に並べる。文面が行の題名で、下に届いた日時。未読は
 * 題名を太字にし、行末に緑の点を置く（web と同じ）。文面は web と同じ
 * `buildNotificationMessage` で辞書から引く。
 *
 * 押すと遷移先（いまの種別はすべてプラン画面の `/mypage/plan`）へ進み、
 * 未読なら既読にする（`onRead`。既読化の通信は待たない — web と同じく遷移を
 * 止めない）。遷移先は web と共有の `notificationHref` が決め、両方にある
 * パスしか返さない（`link.ts` の TSDoc）。遷移先を持たない種別（退役した
 * 種別）は押せない行として出す。
 *
 * 本文を持つ通知（運営が本文を書いた付与。`buildNotificationDetail`）は、押しても
 * 遷移せずにその場で開き、本文と遷移先へのリンクを出す（web と同じ）。
 * 開いたときに既読にする。
 *
 * 行はマイページのモーダルの中に並ぶので、遷移は `useOpenFromModal` で開く。
 * いまの行き先（プラン画面）は同じモーダルの中に積み、将来モーダルの外の画面を
 * 返す種別が増えても、モーダルを閉じてから積む（閉じずに積むとモーダルの下に
 * 入って見えない）。
 *
 * @param read - 既読か（サーバーの値に、この画面で押した分を重ねたもの）
 * @param onRead - 未読の行を押したときに呼ぶ
 */
export function NotificationRow({
  notification,
  read,
  onRead,
}: {
  readonly notification: MobileNotification;
  readonly read: boolean;
  readonly onRead: () => void;
}) {
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const locale = useAppLocale();
  const openFromModal = useOpenFromModal();
  const message = buildNotificationMessage(
    notification.type,
    notification.metadata,
    locale,
  );
  const text = t(`messages.${message.key}`, message.values);
  // 日時は JST のまま、表記だけアプリの言語に合わせる
  const date = formatJstDateTimeWithZone(
    new Date(notification.createdAt),
    locale,
  );
  // 読み上げの区切りは言語に依る（日本語「、」・英語「, 」）
  const separator = tCommon("listSeparator");
  const href = notificationHref(notification.type);
  const detail = buildNotificationDetail(
    notification.type,
    notification.metadata,
  );
  const leading = <NotificationTypeIcon type={notification.type} />;
  const trailing = read ? undefined : <UnreadDot />;

  if (detail !== undefined) {
    return (
      <ExpandableRow
        testID={`notification-${notification.id}`}
        title={text}
        description={date}
        leading={leading}
        trailing={trailing}
        plainTitle={read}
        detail={detail}
        accessibilityLabel={
          read
            ? [text, date].join(separator)
            : [t("unread"), text, date].join(separator)
        }
        onExpand={() => {
          if (!read) onRead();
        }}
        onViewPlan={href === undefined ? undefined : () => openFromModal(href)}
      />
    );
  }

  if (href === undefined) {
    return (
      <StaticRow
        title={text}
        description={date}
        leading={leading}
        trailing={trailing}
        plainTitle={read}
      />
    );
  }

  return (
    <LinkRow
      testID={`notification-${notification.id}`}
      title={text}
      description={date}
      leading={leading}
      trailing={trailing}
      plainTitle={read}
      accessibilityLabel={
        read
          ? [text, date].join(separator)
          : [t("unread"), text, date].join(separator)
      }
      onPress={() => {
        if (!read) onRead();
        openFromModal(href);
      }}
    />
  );
}

/**
 * 押すとその場で本文を開く行（本文を持つ通知）。並びは `LinkRow` と同じで、
 * 右端は開閉を示す下向きの矢印（開くと上向き）
 */
function ExpandableRow({
  title,
  description,
  leading,
  trailing,
  plainTitle,
  detail,
  accessibilityLabel,
  onExpand,
  onViewPlan,
  testID,
}: {
  readonly title: string;
  readonly description: string;
  readonly leading: ReactNode;
  readonly trailing: ReactNode;
  readonly plainTitle: boolean;
  readonly detail: NotificationDetail;
  readonly accessibilityLabel: string;
  readonly onExpand: () => void;
  /** 遷移先へのリンク。遷移先を持たない種別は undefined（リンクを出さない） */
  readonly onViewPlan: (() => void) | undefined;
  readonly testID: string;
}) {
  const colors = useColors();
  const styles = useStyles();
  const t = useTranslations("notifications");
  const [expanded, setExpanded] = useState(false);
  return (
    <View>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded }}
        onPress={() => {
          if (!expanded) onExpand();
          setExpanded(!expanded);
        }}
        style={({ pressed }) => [styles.staticRow, pressed && styles.pressed]}
      >
        <View style={styles.side}>{leading}</View>
        <View style={styles.body}>
          <Text style={[styles.staticTitle, plainTitle && styles.plainTitle]}>
            {title}
          </Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        {trailing !== undefined && <View style={styles.side}>{trailing}</View>}
        <View style={[styles.side, expanded && styles.chevronExpanded]}>
          <ChevronDownIcon size={18} color={colors.surface400} />
        </View>
      </Pressable>
      {expanded && (
        <View style={styles.detail} testID={`${testID}-detail`}>
          <Text style={styles.detailBody}>{detail.body}</Text>
          {onViewPlan !== undefined && (
            <View style={styles.detailLink}>
              <TextLink onPress={onViewPlan}>{t("detail.viewPlan")}</TextLink>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/** 未読の印（web の行末の緑の点）。読み上げは行の名前が持つ */
function UnreadDot() {
  const styles = useStyles();
  return <View style={styles.dot} />;
}

/**
 * 押せない通知の行（遷移先を持たない種別）。`LinkRow` と同じ並びで、
 * 矢印と押したときの地の色だけを持たない
 */
function StaticRow({
  title,
  description,
  leading,
  trailing,
  plainTitle,
}: {
  readonly title: string;
  readonly description: string;
  readonly leading: ReactNode;
  readonly trailing: ReactNode;
  readonly plainTitle: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.staticRow}>
      <View style={styles.side}>{leading}</View>
      <View style={styles.body}>
        <Text style={[styles.staticTitle, plainTitle && styles.plainTitle]}>
          {title}
        </Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      {trailing !== undefined && <View style={styles.side}>{trailing}</View>}
    </View>
  );
}

/** 見た目の系統ごとの色の組（丸の枠・地・記号） */
const useToneColors = themed(
  (
    colors,
  ): Readonly<
    Record<
      NotificationAppearance["tone"],
      {
        readonly border: string;
        readonly background: string;
        readonly foreground: string;
      }
    >
  > => ({
    good: {
      border: colors.success,
      background: colors.successSubtle,
      foreground: colors.successStrong,
    },
    revoked: {
      border: colors.destructive,
      background: colors.destructiveSubtle,
      foreground: colors.destructive,
    },
    neutral: {
      border: colors.surface300,
      background: colors.surface50,
      foreground: colors.surface600,
    },
  }),
);

/** 記号ごとのアイコンの描き方（色は系統の記号の色を受け取る） */
const ICONS: Readonly<
  Record<NotificationAppearance["icon"], (color: string) => ReactNode>
> = {
  check: (color) => <CheckIcon size={16} color={color} />,
  gift: (color) => <GiftIcon size={16} color={color} />,
  close: (color) => <CloseIcon size={16} color={color} />,
  clock: (color) => <ClockIcon size={16} color={color} />,
};

/**
 * 行頭の種別のアイコン（web の `NotificationTypeIcon`）。装飾なので読み上げない
 * （文面が内容を持つ）。丸の 2px の枠は状態の印（面の枠ではない）。種別ごとの
 * 見た目は web と共有の `notificationAppearance` が決め、ここは色とアイコンを当てるだけ
 */
function NotificationTypeIcon({ type }: { readonly type: string }) {
  const styles = useStyles();
  const appearance = notificationAppearance(type);
  const { border, background, foreground } = useToneColors()[appearance.tone];
  const icon = ICONS[appearance.icon];
  return (
    <View
      {...hiddenFromAccessibility()}
      style={[
        styles.icon,
        { borderColor: border, backgroundColor: background },
      ]}
    >
      {icon(foreground)}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.action,
    },
    icon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    // `LinkRow` の枠の中の行と同じ余白・揃え（左右の部品は行の高さの中央）
    staticRow: {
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
    body: {
      flex: 1,
      minWidth: 0,
    },
    staticTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.foreground,
    },
    plainTitle: {
      fontWeight: "400",
    },
    description: {
      marginTop: 2,
      fontSize: 13,
      lineHeight: 18,
      color: colors.surface500,
    },
    pressed: {
      backgroundColor: colors.surface50,
    },
    chevronExpanded: {
      transform: [{ rotate: "180deg" }],
    },
    // 本文の左端を題名にそろえる（行の左余白 16 + アイコン 32 + 間 12）
    detail: {
      paddingLeft: 60,
      paddingRight: 16,
      paddingBottom: 14,
      gap: 8,
    },
    detailBody: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.foreground,
    },
    detailLink: {
      alignItems: "flex-start",
    },
  }),
);
