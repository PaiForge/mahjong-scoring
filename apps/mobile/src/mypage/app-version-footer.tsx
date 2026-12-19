import { StyleSheet, Text } from "react-native";
import { useTranslations } from "use-intl";

import { APP_BUILD_NUMBER, APP_VERSION } from "../app-version/app-version";
import { formatAppVersion } from "../app-version/app-version-label";
import { themed } from "../lib/use-theme";

/**
 * マイページの末尾のアプリの版（「バージョン 1.2.0 (45)」）
 * アプリバージョン表示
 *
 * 入れているビルドを利用者自身が確かめるためのもの。iOS では EAS のビルド番号を
 * 括弧で添え、同じ版の TestFlight のビルドとストアのビルドを見分けられるようにする
 * （App Store Connect の TestFlight の一覧に同じ番号が並ぶ）。押せる行にはせず、
 * 「その他」の下に小さく出すだけにする。版を読めないとき（画面確認用の web 版の
 * 一部）は何も出さない。長押しで選んでコピーできる（問い合わせに貼れるように）。
 */
export function AppVersionFooter() {
  const styles = useStyles();
  const t = useTranslations("mobileApp");
  const label = formatAppVersion(APP_VERSION, APP_BUILD_NUMBER);
  if (label === undefined) return null;
  return (
    <Text style={styles.text} selectable testID="mypage-app-version">
      {t("version", { version: label })}
    </Text>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: {
      color: colors.mutedForeground,
      fontSize: 13,
      textAlign: "center",
    },
  }),
);
