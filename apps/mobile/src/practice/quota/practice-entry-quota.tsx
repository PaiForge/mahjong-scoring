import { type ReactNode, useCallback, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { hasUnlimitedPractice } from "@mahjong-scoring/features/billing/plans";
import type { BeginPracticeQuestionResult } from "@mahjong-scoring/features/quota/answer";
import {
  PRACTICE_QUOTA_LIMITS,
  type QuotaMenu,
} from "@mahjong-scoring/features/quota/limits";

import { useAuth } from "../../auth/use-auth";
import { IAP_AVAILABLE } from "../../billing/iap-availability";
import { usePlanOffers } from "../../billing/use-plan-offers";
import { Chip } from "../../components/chip";
import { CrownIcon, InfinityIcon } from "../../components/icons/icons";
import { TextLink } from "../../components/text-link";
import { useLiveRegion } from "../../hooks/use-live-region";
import { radius } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";
import { peekPracticeQuotaAnswer } from "./use-practice-quota";

/**
 * 今日の残り。読み込み中は `loading`、確かめられなければ `unavailable`
 */
type EntryQuotaState =
  | { readonly kind: "loading" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "loaded"; readonly quota: BeginPracticeQuestionResult };

/**
 * 練習一覧のカードの下に出す今日の利用枠（web の `PracticeEntryQuota`）
 * 入口の利用枠
 *
 * 枠を消費せずに読み（盤面の残数の取り直しと同じ経路）、始める前に残りと
 * 利用条件を伝える。読み込み中 / 確認できない / Pro の無制限 / 残り n 問 /
 * 本日分終了、ゲストには「ログインすると 1 日 n 問」を添える。画面が前面に
 * 戻るたびに読み直す（盤面で解いた・ログインした・購入した後に戻ってくる）。
 *
 * iOS で販売中のときだけ出す。Android と販売していない間は回数制限が無く、
 * 出す中身が無い。web の「Pro なら回数無制限」（料金ページへのリンク）は
 * 出さない — アプリの外での購入への誘導と読まれうる（審査ガイドライン 3.1.1）。
 * Pro の案内はペイウォールとマイページのプラン画面が持つ。
 *
 * @design 販売中か確かめている間も場所を取る
 *
 * 販売中の商品（`usePlanOffers`。起動中に 1 回読んでキャッシュする）を読み終える
 * までは、残数を読み込み中と同じ表示（{@link EntryQuotaPending}。同じ
 * `minHeight` と文言）で場所を取る。以前は何も描かず、読み終えた瞬間にこの
 * 欄が現れて下のカード・節を押し下げていた。iOS ではふつう販売中なので、
 * そのまま残数の読み込み中 → 結果へ高さを変えずにつながる。販売していない
 * （空・読めなかった）と分かったら消える — このときだけ下が詰まる（受け入れた
 * ずれ）。ストアを使えないビルド（`IAP_AVAILABLE` が false。ストアに出す
 * Android）は商品を読まず、最初から何も描かない。
 */
export function PracticeEntryQuota({ menu }: { readonly menu: QuotaMenu }) {
  const offers = usePlanOffers();
  if (!IAP_AVAILABLE) return null;
  if (offers === undefined) return <EntryQuotaPending menu={menu} />;
  if (offers.length === 0) return null;
  return <EntryQuota menu={menu} />;
}

/**
 * 販売中か確かめている間の欄。残数の読み込み中（`EntryQuota` の `loading`）と
 * 同じ枠と文言で、続けて残数を読み始めても見た目が変わらない
 */
function EntryQuotaPending({ menu }: { readonly menu: QuotaMenu }) {
  const styles = useStyles();
  const t = useTranslations("practiceQuota.entry");
  return (
    <View style={styles.root} testID={`practice-entry-quota-pending-${menu}`}>
      <Text style={styles.text}>{t("loading")}</Text>
    </View>
  );
}

function EntryQuota({ menu }: { readonly menu: QuotaMenu }) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("practiceQuota.entry");
  const tQuota = useTranslations("practiceQuota");
  const router = useRouter();
  const { status } = useAuth();
  const [state, setState] = useState<EntryQuotaState>({ kind: "loading" });
  // 古い要求の結果が新しい要求の結果を上書きしないよう、最後の要求だけを採る
  const latest = useRef(0);

  // ログインの状態が変わったら（ログイン・ログアウト）数え方が変わるので読み直す
  useFocusEffect(
    useCallback(() => {
      if (status === "loading") return;
      const request = ++latest.current;
      void peekPracticeQuotaAnswer(menu).then((quota) => {
        if (request !== latest.current) return;
        setState(
          quota === undefined
            ? { kind: "unavailable" }
            : { kind: "loaded", quota },
        );
      });
    }, [menu, status]),
  );

  // 画面に出す文と読ませる文（`message`）を同じ分岐・同じ呼び出しから組み、ずれないようにする。
  // 読み込み中は読ませず、読み込みが終わった時点で結果を読む。リンクの文言は含めない
  const { body, message } = ((): {
    readonly body: ReactNode;
    readonly message: string | undefined;
  } => {
    if (state.kind === "loading")
      return {
        body: <Text style={styles.text}>{t("loading")}</Text>,
        message: undefined,
      };
    if (state.kind === "unavailable") {
      const text = t("unavailable");
      return { body: <Text style={styles.text}>{text}</Text>, message: text };
    }
    const { quota } = state;
    if (quota.remaining === "unlimited") {
      if (!hasUnlimitedPractice(quota.benefits)) {
        const text = t("unlimited");
        return {
          body: <Text style={styles.strong}>{text}</Text>,
          message: text,
        };
      }
      const text = t("proUnlimited");
      // 運営から付与された Pro（web の VIP の帯と同じ紫の地に金の王冠）
      if (quota.planBadge === "vip")
        return {
          body: (
            <View
              style={styles.vip}
              testID={`practice-entry-quota-vip-${menu}`}
            >
              <CrownIcon size={14} color={colors.amber300} />
              <Text style={styles.vipLabel}>{tQuota("vipBadge")}</Text>
              <InfinityIcon size={16} color={colors.amber100} />
              <Text style={styles.vipText}>{text}</Text>
            </View>
          ),
          message: text,
        };
      return {
        body: (
          <View style={styles.pro}>
            <Chip tone="amber">{tQuota("proBadge")}</Chip>
            <InfinityIcon size={16} color={colors.surface900} />
            <Text style={styles.strong}>{text}</Text>
          </View>
        ),
        message: text,
      };
    }
    const exhausted = quota.remaining === 0;
    const headline = exhausted
      ? t("exhausted")
      : t("remaining", {
          remaining: quota.remaining,
          limit: quota.limit,
        });
    const reset = exhausted ? t("reset") : undefined;
    return {
      body: (
        <>
          <Text style={styles.strong}>{headline}</Text>
          {reset !== undefined && <Text style={styles.text}>{reset}</Text>}
          {!quota.signedIn && (
            <TextLink
              onPress={() => router.push("/sign-in")}
              testID={`practice-entry-quota-sign-in-${menu}`}
            >
              {t("signIn", { limit: PRACTICE_QUOTA_LIMITS[menu].signedIn })}
            </TextLink>
          )}
        </>
      ),
      message: reset === undefined ? headline : [headline, reset].join("\n"),
    };
  })();
  const liveRegion = useLiveRegion(message);

  return (
    <View
      style={styles.root}
      {...liveRegion}
      testID={`practice-entry-quota-${menu}`}
    >
      {body}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // 読み込み中から結果へ切り替わるときの高さの跳ねを抑える（web の min-h-16）
    root: {
      minHeight: 48,
      justifyContent: "center",
      alignItems: "center",
      gap: 4,
    },
    text: {
      textAlign: "center",
      fontSize: 13,
      lineHeight: 20,
      color: colors.surface500,
    },
    strong: {
      textAlign: "center",
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "700",
      color: colors.surface900,
    },
    pro: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    vip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.amber300,
      backgroundColor: colors.vip,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    vipLabel: {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: "900",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.amber100,
    },
    vipText: {
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "700",
      color: colors.amber100,
    },
  }),
);
