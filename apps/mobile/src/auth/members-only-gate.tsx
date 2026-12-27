import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useAuth } from "./use-auth";
import { Button } from "../components/button";
import { SymbolIcon } from "../components/icons/symbol-icon";
import { TextLink } from "../components/text-link";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";

/** 案内の文言（翻訳済み） */
interface MembersGateLabels {
  readonly title: string;
  /** 登録ボタン */
  readonly cta: string;
  /** ログインのリンク */
  readonly signIn: string;
}

/** 中身の代わりに案内のカードだけを置く（設定） */
interface MembersCardGateProps {
  readonly labels: MembersGateLabels & { readonly description: string };
  readonly teaser?: undefined;
  readonly contents?: undefined;
}

/** 中身の冒頭を薄れさせて終え、残りの内容と案内を続ける（読み物） */
interface MembersTeaserGateProps {
  readonly labels: MembersGateLabels;
  /** ゲストにも見せる冒頭。末尾の数行は薄れて読めなくなる */
  readonly teaser: ReactNode;
  /** 残っている内容の名前。鍵を付けて並べ、続きの分量を伝える */
  readonly contents: readonly string[];
}

type MembersOnlyGateProps = (MembersCardGateProps | MembersTeaserGateProps) & {
  /** 案内の印。登録・ログインは `-sign-up` / `-sign-in` を付けて引く */
  readonly testID: string;
  readonly children: ReactNode;
};

/** 冒頭の末尾を薄れさせる高さ（本文のおよそ 4 行） */
const FADE_HEIGHT = 104;

/**
 * ログイン中だけ中身を見せるゲート（設定・手牌パターンの解説の後半）
 * 会員限定ゲート
 *
 * ゲストには中身の代わりに登録・ログインの案内を出す。設定は案内のカードだけを
 * 置く。読み物（解説の後半）は `teaser` を渡し、冒頭を薄れさせて終えてから、残りの
 * 内容の一覧と案内を続ける。
 *
 * @design web のようにぼかしを重ねない
 * web は中身をぼかして上に案内を重ねるが、ネイティブでは見慣れない形になる。
 * かといって読み物の途中に案内のカードだけを出すと、急に切れたように見え、続きが
 * どれだけあるかも分からない。
 *
 * ログインを出せないビルド（接続先が無い）は登録できないので、ゲートを
 * 掛けずに中身を出す。保存したログイン状態を読んでいる間は中身も案内も出さない
 * （`teaser` があれば冒頭だけを見せる）。
 */
export function MembersOnlyGate(props: MembersOnlyGateProps) {
  const styles = useStyles();
  const colors = useColors();
  const { status } = useAuth();
  if (status === "loading") {
    if (props.contents !== undefined) return <FadeOut>{props.teaser}</FadeOut>;
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }
  if (status !== "signedOut") return props.children;
  if (props.contents === undefined)
    return <MembersGateCard labels={props.labels} testID={props.testID} />;
  return (
    <View style={styles.teaserGate}>
      <FadeOut>{props.teaser}</FadeOut>
      <View style={styles.remaining} testID={props.testID}>
        <Text style={styles.title}>{props.labels.title}</Text>
        <View style={styles.contents}>
          {props.contents.map((content) => (
            <View key={content} style={styles.contentRow}>
              <SymbolIcon name="lock" size={18} color={colors.surface500} />
              <Text style={styles.content}>{content}</Text>
            </View>
          ))}
        </View>
        <MembersGateActions labels={props.labels} testID={props.testID} />
      </View>
    </View>
  );
}

/** 中身の末尾を画面の地へ薄れさせる */
function FadeOut({ children }: { readonly children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View>
      {children}
      <Svg style={styles.fade} width="100%" height={FADE_HEIGHT}>
        <Defs>
          <LinearGradient id="members-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.card} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.card} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#members-fade)" />
      </Svg>
    </View>
  );
}

function MembersGateCard({
  labels,
  testID,
}: {
  readonly labels: MembersCardGateProps["labels"];
  readonly testID: string;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.frame, styles.card]} testID={testID}>
      <View style={styles.texts}>
        <Text style={styles.title}>{labels.title}</Text>
        <Text style={styles.description}>{labels.description}</Text>
      </View>
      <MembersGateActions labels={labels} testID={testID} />
    </View>
  );
}

/** 登録のボタンとログインのリンク */
function MembersGateActions({
  labels,
  testID,
}: {
  readonly labels: MembersGateLabels;
  readonly testID: string;
}) {
  const styles = useStyles();
  const router = useRouter();
  return (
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
    teaserGate: {
      gap: 24,
    },
    fade: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
    },
    remaining: {
      gap: 20,
    },
    contents: {
      gap: 12,
    },
    contentRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    content: {
      flex: 1,
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface700,
    },
    // ボタンとその下の補助リンクの間は web の `SUB_LINK_GAP`（16）
    actions: {
      gap: 16,
      alignItems: "center",
    },
  }),
);
