import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { HaiKindId } from "@mahjong-scoring/core";
import type {
  PracticeCardVisual as CardVisual,
  ResolvedSubject,
} from "@mahjong-scoring/features/practice/card-visual";
import { orderFuHan } from "@mahjong-scoring/features/settings/fu-han-order";

import { TehaiHand } from "../../board/tehai-hand";
import { useFuHanOrder } from "../../hooks/use-display-settings-store";
import { radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";
import { LocaleHai } from "../../components/locale-hai";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";

/** 出題があらかじめ示している値のピル（鳴き・翻数）。琥珀色は「前提」の色 */
function VisualPill({ label }: { readonly label: string }) {
  const styles = useStyles();
  return <Text style={styles.pill}>{label}</Text>;
}

/** 帯の上段 */
function SubjectContent({ subject }: { readonly subject: ResolvedSubject }) {
  const styles = useStyles();
  const fuHanOrder = useFuHanOrder();
  if (subject.kind === "hand") {
    return <CardVisualHand tiles={subject.tiles} />;
  }
  if (subject.kind === "fuHan") {
    return (
      <Text style={styles.label}>
        {orderFuHan(fuHanOrder, { fu: subject.fu, han: subject.han }).join(" ")}
      </Text>
    );
  }
  if (subject.kind === "labels") {
    return (
      <View style={styles.inline}>
        {subject.pill !== undefined && <VisualPill label={subject.pill} />}
        <Text style={styles.label}>{subject.text}</Text>
      </View>
    );
  }
  const size = subject.size ?? "sm";
  return (
    <View style={styles.inline}>
      {/* まとまりの間は牌と牌の間より広く空ける（面子と雀頭が 1 続きに見えないように） */}
      <View style={[styles.inline, styles.groups]}>
        {subject.groups.map((group, i) => (
          <View key={i} style={styles.tiles}>
            {group.map((hai, j) => (
              <LocaleHai key={j} hai={hai} size={size} alt="" />
            ))}
          </View>
        ))}
      </View>
      {subject.agariHai !== undefined && (
        <>
          <Text style={styles.plus}>+</Text>
          <LocaleHai hai={subject.agariHai} size={size} alt="" />
        </>
      )}
    </View>
  );
}

/**
 * 練習カードの例示の帯（web の `PracticeCardVisual`）
 * 例示の帯
 *
 * 卓と同じ面（`table`）に、その練習の出題で見えるもの（牌・役名・符と翻）と
 * 答えの単位（「符は？」）を並べる。何を例示するかは features の
 * `practiceCardVisual` が決める。読み上げには載せない（練習名と重複する）。
 */
export function PracticeCardVisual({
  visual,
}: {
  readonly visual: CardVisual;
}) {
  const styles = useStyles();
  return (
    <CardVisualBand>
      <SubjectContent subject={visual.subject} />
      <View style={styles.inline}>
        {visual.note !== undefined && <VisualPill label={visual.note} />}
        <Text style={styles.unit}>{visual.unitLabel}</Text>
      </View>
    </CardVisualBand>
  );
}

/**
 * カードの例示の帯の面（卓と同じ `table`。web の `CardVisualBand`）
 * 例示の帯の面
 *
 * 面は外観で替わる（ライトは濃い緑、ダークは紺）が、上の文字は両方の外観で白、
 * 補足の小札は web と同じ淡い琥珀（`amber50` の地に amber-700）のまま。どちらも
 * 卓の濃い面の上に載るので、外観で替えなくても読める。
 *
 * 練習カードと広告カード（`NativeAdCard`）が同じ面を使う。練習一覧に広告
 * カードが混ざったとき、帯の色・高さ・角丸が 1 枚だけ違うと別の部品に見える。
 * 読み上げには載せない（カードの見出しが同じことを言っている）。
 */
export function CardVisualBand({ children }: { readonly children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.band} {...hiddenFromAccessibility()}>
      {children}
    </View>
  );
}

/**
 * 帯に並べる手牌（web の `CardVisualHand`）。出題盤面と同じ `TehaiHand` が
 * 幅いっぱいまで自動で縮めて描く
 * 帯の手牌
 */
export function CardVisualHand({
  tiles,
}: {
  readonly tiles: readonly HaiKindId[];
}) {
  const styles = useStyles();
  return (
    <View style={styles.hand}>
      <TehaiHand tehai={{ closed: tiles, exposed: [] }} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    band: {
      height: 80,
      overflow: "hidden",
      borderRadius: radius.lg,
      backgroundColor: colors.table,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    hand: {
      alignSelf: "stretch",
    },
    inline: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    groups: {
      gap: 12,
    },
    tiles: {
      flexDirection: "row",
      gap: 4,
    },
    plus: {
      fontSize: 14,
      color: "rgba(255,255,255,0.8)",
    },
    pill: {
      overflow: "hidden",
      borderRadius: 9999,
      backgroundColor: colors.amber50,
      paddingHorizontal: 8,
      paddingVertical: 2,
      fontSize: 10,
      fontWeight: "600",
      color: "#b45309",
    },
    label: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.white,
    },
    unit: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.white,
    },
  }),
);
