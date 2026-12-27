import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { useAuth } from "./use-auth";
import { Button } from "../components/button";
import { TextLink } from "../components/text-link";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";

/** 案内のカードの文言（翻訳済み） */
interface MembersGateLabels {
  readonly title: string;
  readonly description: string;
  /** 登録ボタン */
  readonly cta: string;
  /** ログインのリンク */
  readonly signIn: string;
}

interface MembersOnlyGateProps {
  readonly labels: MembersGateLabels;
  /** 案内のカードの印。登録・ログインは `-sign-up` / `-sign-in` を付けて引く */
  readonly testID: string;
  readonly children: ReactNode;
}

/**
 * ログイン中だけ中身を見せるゲート（設定・手牌パターンの解説の後半）
 * 会員限定ゲート
 *
 * ゲストには中身の代わりに登録・ログインの案内を出す。web の設定のゲートは中身を
 * ぼかして上に案内を重ねるが、ぼかしの重ね掛けはネイティブでは見慣れない形なので、
 * 案内のカードだけを置く。
 *
 * ログインを出せないビルド（接続先が無い）は登録できないので、ゲートを
 * 掛けずに中身を出す。保存したログイン状態を読んでいる間は中身も案内も出さない。
 */
export function MembersOnlyGate({
  labels,
  testID,
  children,
}: MembersOnlyGateProps) {
  const styles = useStyles();
  const colors = useColors();
  const { status } = useAuth();
  if (status === "loading") {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }
  if (status === "signedOut")
    return <MembersGateCard labels={labels} testID={testID} />;
  return children;
}

function MembersGateCard({
  labels,
  testID,
}: Omit<MembersOnlyGateProps, "children">) {
  const styles = useStyles();
  const router = useRouter();
  return (
    <View style={[styles.frame, styles.card]} testID={testID}>
      <View style={styles.texts}>
        <Text style={styles.title}>{labels.title}</Text>
        <Text style={styles.description}>{labels.description}</Text>
      </View>
      <View style={styles.actions}>
        <Button
          size="lg"
          fullWidth
          testID={`${testID}-sign-up`}
          onPress={() => router.push("/sign-up")}
        >
          {labels.cta}
        </Button>
        <TextLink
          testID={`${testID}-sign-in`}
          onPress={() => router.push("/sign-in")}
        >
          {labels.signIn}
        </TextLink>
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: panelFrameStyle(colors),
    loading: {
      paddingVertical: 48,
      alignItems: "center",
    },
    card: {
      gap: 16,
      padding: 16,
      backgroundColor: colors.brandSubtle,
    },
    texts: {
      gap: 4,
    },
    title: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "600",
      color: colors.surface900,
    },
    description: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    // ボタンとその下の補助リンクの間は web の `SUB_LINK_GAP`（16）
    actions: {
      gap: 16,
      alignItems: "center",
    },
  }),
);
