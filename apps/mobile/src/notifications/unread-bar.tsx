import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";

import { FormMessage } from "../auth/form-message";
import { Button } from "../components/button";
import { themed } from "../lib/use-theme";

/**
 * 通知の一覧の上の「未読 N 件」と「すべて既読にする」
 * 未読件数バー
 *
 * 「あなた宛て」と「お知らせ」が同じものを出し、それぞれ自分の側だけを既読にする
 * （もう片方の未読はまだ見せていない）。未読が無ければ何も出さない。失敗の理由は
 * ボタンの下に出す（トーストにしない。アプリの規約）。
 *
 * @param count - 未読の件数
 * @param onMarkAll - すべて既読にする。届いたかを返す
 */
export function UnreadBar({
  count,
  onMarkAll,
}: {
  readonly count: number;
  readonly onMarkAll: () => Promise<boolean>;
}) {
  const styles = useStyles();
  const t = useTranslations("notifications");
  const [marking, setMarking] = useState(false);
  const [failed, setFailed] = useState(false);

  if (count === 0) return null;

  const markAll = async () => {
    setMarking(true);
    setFailed(false);
    const marked = await onMarkAll();
    setMarking(false);
    setFailed(!marked);
  };

  return (
    <>
      <View style={styles.bar}>
        <Text style={styles.count}>{t("unreadCount", { count })}</Text>
        <Button
          variant="secondary"
          size="sm"
          testID="notifications-mark-all-read"
          disabled={marking}
          onPress={() => void markAll()}
        >
          {t("markAllRead")}
        </Button>
      </View>
      {failed && (
        <FormMessage tone="error">{t("markAllReadFailed")}</FormMessage>
      )}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 16,
    },
    count: {
      fontSize: 15,
      color: colors.surface600,
    },
  }),
);
