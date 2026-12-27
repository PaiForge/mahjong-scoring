import { useRef, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { BlurTargetView, BlurView } from "expo-blur";
import { useRouter } from "expo-router";

import { useAuth } from "./use-auth";
import { Button } from "../components/button";
import { TextLink } from "../components/text-link";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors, useTheme } from "../lib/use-theme";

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
  /**
   * ゲストにスモーク越しに見せる、中身の形（本文は埋め草にしたもの）。渡すと案内を
   * その上に重ね、続きの分量が分かるようにする。省略時は案内のカードだけを置く
   */
  readonly preview?: ReactNode;
  readonly children: ReactNode;
}

/** スモークの濃さ（1〜100）。段落と表の形は分かり、文字は読めない程度 */
const SMOKE_INTENSITY = 20;

/**
 * ログイン中だけ中身を見せるゲート（設定・手牌パターンの解説の後半）
 * 会員限定ゲート
 *
 * ゲストには中身の代わりに登録・ログインの案内を出す。読み物の続き（解説の後半）は、
 * どれだけ続くかが分からないと登録する理由にならないので、`preview` を渡して web と
 * 同じくスモークで覆い、その上に案内を重ねる。設定は案内のカードだけを置く。
 *
 * ログインを出せないビルド（接続先が無い）は登録できないので、ゲートを
 * 掛けずに中身を出す。保存したログイン状態を読んでいる間は中身も案内も出さない
 * （`preview` があればスモークだけを見せる）。
 */
export function MembersOnlyGate({
  labels,
  testID,
  preview,
  children,
}: MembersOnlyGateProps) {
  const styles = useStyles();
  const colors = useColors();
  const { status } = useAuth();
  if (status === "loading") {
    if (preview !== undefined) return <Smoked preview={preview} />;
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }
  if (status === "signedOut") {
    const card = <MembersGateCard labels={labels} testID={testID} />;
    if (preview === undefined) return card;
    return <Smoked preview={preview}>{card}</Smoked>;
  }
  return children;
}

/**
 * 中身の形をスモークで覆い、その上に案内を重ねる
 *
 * React Native の `filter: blur` は iOS では既定で効かないので、OS のぼかし
 * （`expo-blur`）を上に敷く。Android 11 以前はぼかしが重いので半透明の幕になる。
 */
function Smoked({
  preview,
  children,
}: {
  readonly preview: ReactNode;
  readonly children?: ReactNode;
}) {
  const styles = useStyles();
  const { scheme } = useTheme();
  const targetRef = useRef<ComponentRef<typeof View>>(null);
  return (
    <View>
      <BlurTargetView
        ref={targetRef}
        pointerEvents="none"
        {...hiddenFromAccessibility()}
      >
        {preview}
      </BlurTargetView>
      <BlurView
        style={StyleSheet.absoluteFill}
        tint={scheme}
        intensity={SMOKE_INTENSITY}
        blurMethod="dimezisBlurViewSdk31Plus"
        blurTarget={targetRef}
      />
      <View style={[StyleSheet.absoluteFill, styles.overlay]}>{children}</View>
    </View>
  );
}

function MembersGateCard({
  labels,
  testID,
}: Pick<MembersOnlyGateProps, "labels" | "testID">) {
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
    // 続きの最初の見出しが案内の上に覗く位置
    overlay: {
      paddingTop: 64,
      paddingHorizontal: 8,
    },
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
