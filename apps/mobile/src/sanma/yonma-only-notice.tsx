import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";

import { useTableMode } from "../hooks/use-table-mode";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed } from "../lib/use-theme";

/** 注記の文言（`common` のキー） */
const MESSAGE_KEYS = {
  practice: "tableFormat.yonmaOnlyPractice",
  rank: "tableFormat.yonmaOnlyRank",
  records: "tableFormat.yonmaOnlyRecords",
} as const;

type YonmaOnlySubject = keyof typeof MESSAGE_KEYS;

/**
 * 三麻のモードで四麻だけの画面を開いた人への注記（web の同名の部品）
 * 四麻のみの注記
 *
 * ホームと練習一覧は三麻のあいだ四麻だけの入口を出さないが、道場のタブ・レッスンの
 * 中のリンクからは開ける。三麻を選んだまま四麻の問題が始まるので、食い違いをここで
 * 断る。四麻のモードでは何も出さない。
 */
export function YonmaOnlyNotice({
  subject,
}: {
  /**
   * 何が四麻だけなのか。練習 1 つか、段級位（道場・昇級試験）か、記録を見せる画面
   * （マイレコード・ランキング）か
   */
  readonly subject: YonmaOnlySubject;
}) {
  const styles = useStyles();
  const t = useTranslations("common");
  const { tableFormat } = useTableMode();
  if (tableFormat !== "sanma") return undefined;
  return (
    <View style={styles.notice} testID="yonma-only-notice">
      <Text style={styles.text}>{t(MESSAGE_KEYS[subject])}</Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    notice: {
      ...panelFrameStyle(colors),
      backgroundColor: colors.surface50,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    text: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.surface700,
    },
  }),
);
