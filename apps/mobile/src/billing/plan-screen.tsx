import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useFormatter, useTranslations } from "use-intl";
import type {
  MobilePlanOffer,
  MobilePlanPurchase,
  MobilePlanResponse,
  MobilePlanStatus,
} from "@mahjong-scoring/features/billing/mobile-api";
import { planBadgeOf } from "@mahjong-scoring/features/billing/plan-badge";
import { PurchaseProvider } from "@mahjong-scoring/features/billing/provider";
import { formatJstDeadline } from "@mahjong-scoring/features/jst";

import { Button } from "../components/button";
import { DataTable } from "../components/data-table";
import { SectionTitle } from "../components/section-title";
import { showToast } from "../components/toast";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";
import { LoadingIndicator } from "../components/load-state";
import { MypageLoadFailed } from "../mypage/mypage-gate";
import {
  IapErrorCode,
  fetchIapProducts,
  onIapPurchaseError,
  type IapProduct,
} from "./iap";
import { IAP_STORE } from "./iap-availability";
import { PlanBadge } from "./plan-badge";
import {
  planLineupOf,
  planNoteKeysOf,
  planPurchaseSectionsOf,
  type PlanLineup,
} from "./plan-lineup";
import { buyButtonStateOf } from "./purchase-sync";
import { usePlan } from "./use-plan";
import {
  buyIapProduct,
  restoreIapPurchases,
  usePurchaseRecording,
} from "./use-purchase-sync";
import { usePullToRefresh } from "../components/screen-refresh";
import { useAppLocale } from "../lib/use-app-locale";

/**
 * プラン画面の中身（ログイン中でユーザー名を決めた人）
 * プラン画面
 *
 * web の購入状況（`/mypage/plan`）と同じ構成に、購入と復元を足したもの:
 * 現在の状態 → プランを選ぶ → ご購入前に → 購入を復元 → 購入履歴。Pro が有効な間は
 * 現在の状態と購入履歴だけにする（`planPurchaseSectionsOf`）。
 *
 * web と違うもの:
 * - 購入は App Store のアプリ内課金で、この画面の中で行う。価格は StoreKit の
 *   `displayPrice`（端末の地域の通貨）で、web の価格・料金ページ・特定商取引法の
 *   表記・Stripe には触れない（審査ガイドライン 3.1.1。アプリの外での購入への
 *   誘導と読まれうる）
 * - 購入履歴に金額の列が無い（web の価格が見えると App Store の価格との差が
 *   問い合わせの種になる）。購入元（Web / App Store）は出す
 * - 運営からの付与は状態にだけ出し、付与の表は持たない
 * - 領収書の在処は App Store の購入にだけ添える（web の Stripe の案内は出さない）
 *
 * 届いた取引はルートの購入の同期（`usePurchaseSync`）が記録し、記録後の
 * プランがこの画面に渡る。押した購入ボタンは、購入画面を開いてから取引の
 * 記録が終わるまで処理中のままにする（`buyIapProduct`）— 購入画面が閉じてから
 * 記録されるまでの間、状態は無料のままなので、ボタンが戻ると「買えていない」
 * ように見える。
 */
export function PlanScreenBody({ userId }: { readonly userId: string }) {
  const t = useTranslations("mobilePlan");
  const { state, reload } = usePlan(userId);
  usePullToRefresh(reload);
  if (state.kind === "loading") return <LoadingIndicator />;
  if (state.kind === "failed")
    return <MypageLoadFailed message={t("loadFailed")} onRetry={reload} />;
  return <PlanBody userId={userId} plan={state.value} />;
}

function PlanBody({
  userId,
  plan,
}: {
  readonly userId: string;
  readonly plan: MobilePlanResponse;
}) {
  const styles = useStyles();
  const t = useTranslations("mobilePlan");
  const recording = usePurchaseRecording();
  /**
   * 購入シートを開いてから、その取引の記録が終わるまでの商品（`buyIapProduct`
   * が返るまで）。押した方だけを処理中にし、他の商品と復元は止める。商品の
   * カードの外に持つのは、復元のボタンも同じ値で止めるため — 記録が始まる前
   * （取引がまだ届いていない間）は `recording` が false で、復元だけが押せて
   * しまう
   */
  const [purchasing, setPurchasing] = useState<string | undefined>(undefined);
  const sections = planPurchaseSectionsOf(plan);
  const lineup = planLineupOf(plan.offers);
  return (
    <>
      <View style={styles.section}>
        <SectionTitle>{t("status.title")}</SectionTitle>
        <StatusCard status={plan.status} />
      </View>
      {sections.offers !== "hidden" && (
        <View style={styles.section}>
          <SectionTitle>{t("offers.title")}</SectionTitle>
          {sections.offers === "buy" ? (
            <Offers
              userId={userId}
              offers={plan.offers}
              lineup={lineup}
              busy={recording}
              purchasing={purchasing}
              onPurchasingChange={setPurchasing}
            />
          ) : (
            <Text style={styles.body}>
              {lineup === "lifetimeOnly"
                ? t("alreadyActiveLifetimeOnly")
                : t("alreadyActive")}
            </Text>
          )}
        </View>
      )}
      {recording && <RecordingNotice />}
      {sections.notes && <Notes lineup={lineup} />}
      {sections.restore && (
        <Restore
          userId={userId}
          lineup={lineup}
          busy={recording || purchasing !== undefined}
        />
      )}
      <History purchases={plan.purchases} />
    </>
  );
}

/**
 * 購入の直後の取引を記録している間の知らせ（通信に失敗して送り直している間も出る）
 *
 * 置き場所は商品のカードの下。記録は購入ボタンを押した直後に始まるので、先頭に
 * 差し込むと状態・商品・押したボタンがその高さ分だけ下へ動き、押した場所から
 * 目を離させる。押したボタンは記録が終わるまで処理中のままなので、知らせの
 * 役目は「閉じないで」の一文だけで、押した場所より下にあれば足りる
 */
function RecordingNotice() {
  const colors = useColors();
  const styles = useStyles();
  const t = useTranslations("mobilePlan");
  return (
    <View style={styles.notice} accessibilityRole="alert">
      <ActivityIndicator color={colors.action} />
      <Text style={styles.noticeText}>{t("recording")}</Text>
    </View>
  );
}

/**
 * 現在の状態の見出しと 1 行の説明
 *
 * 見出しの横に Pro / VIP のバッジを添える。種類は `planBadgeOf` が `kind` から導き
 * （無料は出さない）、購入と付与が重なる人もサーバーの `kind` が指す 1 つの状態に従う。
 * 見出しの文言（「Pro（付与・〜まで）」等）は期限を運ぶので変えず、バッジは足すだけ —
 * VIP は別のプランではなく、運営から付与された Pro という出どころの印だから。
 */
function StatusCard({ status }: { readonly status: MobilePlanStatus }) {
  const styles = useStyles();
  const t = useTranslations("mobilePlan.status");
  const locale = useAppLocale();
  // 期限は web のプラン表示と同じ書式（英語は時刻と「JST」を添える。日本語は年月日）
  const dateOf = (iso: string) => formatJstDeadline(new Date(iso), locale);
  const [heading, hint] = ((): readonly [string, string] => {
    switch (status.kind) {
      case "free":
        return [t("free"), t("freeHint")];
      case "pass":
        return [t("pass", { until: dateOf(status.until) }), t("passHint")];
      case "lifetime":
        return [t("lifetime"), t("lifetimeHint")];
      case "granted":
        return [
          status.until === undefined
            ? t("granted")
            : t("grantedUntil", { until: dateOf(status.until) }),
          t("grantedHint"),
        ];
      default: {
        const exhaustive: never = status;
        return exhaustive;
      }
    }
  })();
  const badge = planBadgeOf(status);
  return (
    <View style={styles.card} testID="plan-status">
      <View style={styles.statusHeadingRow}>
        <Text style={styles.statusHeading}>{heading}</Text>
        {badge === undefined ? null : (
          // 完成形のキー: mobilePlan.status.badge.pro / mobilePlan.status.badge.vip
          <PlanBadge badge={badge} label={t(`badge.${badge}`)} />
        )}
      </View>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

/**
 * 商品の価格を StoreKit から読む。読み終えるまで undefined
 *
 * 価格が返らない商品（App Store Connect で未承認・StoreKit の設定が無い等）は
 * 結果の中に無く、画面は「価格は購入画面でご確認ください」を出す。
 */
function useIapProducts(
  offers: readonly MobilePlanOffer[],
): ReadonlyMap<string, IapProduct> | undefined {
  const [products, setProducts] = useState<
    ReadonlyMap<string, IapProduct> | undefined
  >();
  const key = offers.map(({ productId }) => productId).join(",");
  useEffect(() => {
    let active = true;
    void fetchIapProducts(key.split(",")).then((fetched) => {
      if (active)
        setProducts(
          new Map(fetched.map((product) => [product.productId, product])),
        );
    });
    return () => {
      active = false;
    };
  }, [key]);
  return products;
}

/** 販売中の商品（30 日パス・買い切り、または買い切りだけ）のカードと購入ボタン */
function Offers({
  userId,
  offers,
  lineup,
  busy,
  purchasing,
  onPurchasingChange,
}: {
  readonly userId: string;
  readonly offers: readonly MobilePlanOffer[];
  readonly lineup: PlanLineup;
  /** 取引を記録している間。重ねて買わせない */
  readonly busy: boolean;
  /** 買っている最中の商品（`PlanBody` が持つ）。押した方だけを処理中にする */
  readonly purchasing: string | undefined;
  readonly onPurchasingChange: (productId: string | undefined) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const t = useTranslations("mobilePlan.offers");
  const tPlan = useTranslations("mobilePlan");
  const products = useIapProducts(offers);

  // 取り消しは知らせない（本人が閉じただけ）。承認待ち（Ask to Buy）は承認されたら
  // 購入の同期が記録するので、待っていることだけ伝える
  useEffect(
    () =>
      onIapPurchaseError((code) => {
        if (code === IapErrorCode.UserCancelled) return;
        showToast(
          code === IapErrorCode.DeferredPayment
            ? tPlan("purchaseDeferred")
            : tPlan("purchaseFailed"),
        );
      }),
    [tPlan],
  );

  const buy = (productId: string) => {
    onPurchasingChange(productId);
    void buyIapProduct(productId, userId).finally(() =>
      onPurchasingChange(undefined),
    );
  };

  return (
    <View style={styles.offers}>
      <Text style={styles.hint}>
        {lineup === "lifetimeOnly" ? t("sharedLifetimeOnly") : t("shared")}
      </Text>
      {offers.map(({ key, productId }) => {
        const price = products?.get(productId)?.displayPrice;
        return (
          <View key={key} style={styles.card} testID={`plan-offer-${key}`}>
            <Text style={styles.offerTitle}>{t(`${key}.title`)}</Text>
            <Text style={styles.body}>{t(`${key}.description`)}</Text>
            {key === "lifetime" && (
              <Text style={styles.hint}>{t("lifetimeScope")}</Text>
            )}
            {products === undefined ? (
              <ActivityIndicator
                color={colors.surface400}
                style={styles.priceLoading}
              />
            ) : price === undefined ? (
              <Text style={styles.hint}>{t("priceUnavailable")}</Text>
            ) : (
              <Text style={styles.price}>{price}</Text>
            )}
            <Button
              size="lg"
              fullWidth
              {...buyButtonStateOf(productId, purchasing, busy)}
              testID={`plan-buy-${key}`}
              onPress={() => buy(productId)}
            >
              {t("buy")}
            </Button>
          </View>
        );
      })}
    </View>
  );
}

/**
 * ご購入前に（購入の条件）
 *
 * @description
 * 箇条書きの印は言語に依らない `•`（U+2022）をコードに持つ。和文の中黒 `・` は英語の画面に
 * 日本語の文字として残り（english-smoke の日本語の文字の検査が落とす）、印は訳文ではないので
 * 辞書にも置かない。レッスン本文・お知らせの箇条書きと同じ印。`•` は `・` より幅が狭いので
 * 行の `gap` で本文との間を空ける。
 */
function Notes({ lineup }: { readonly lineup: PlanLineup }) {
  const styles = useStyles();
  const t = useTranslations("mobilePlan.notes");
  // 返金（`noRefund`）と請求元（`appleBilling`）は App Store の購入の案内で、
  // App Store で売るビルドだけに出す。偽ストアの画面に Apple の案内を出さない。
  // Google Play の返金・請求の文言は、実物の Play の挙動に合わせて後で書く
  // （それまで Google 用の文言は足さない）。OS ではなく選んだストアで決める
  const keys = planNoteKeysOf(lineup).filter(
    (key) => IAP_STORE === "apple" || !APPLE_ONLY_NOTE_KEYS.has(key),
  );
  return (
    <View style={styles.section}>
      <SectionTitle>{t("title")}</SectionTitle>
      <View style={styles.notes}>
        {keys.map((key) => (
          <View key={key} style={styles.noteRow}>
            <Text style={styles.hint}>•</Text>
            <Text style={[styles.hint, styles.noteText]}>{t(key)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** App Store で売るときだけ出す「ご購入前に」の項目（辞書 `mobilePlan.notes` のキー） */
const APPLE_ONLY_NOTE_KEYS: ReadonlySet<string> = new Set([
  "noRefund",
  "appleBilling",
]);

/** 購入を復元 */
function Restore({
  userId,
  lineup,
  busy,
}: {
  readonly userId: string;
  readonly lineup: PlanLineup;
  /** 取引を記録している間、または商品を買っている最中。重ねて送らせない */
  readonly busy: boolean;
}) {
  const styles = useStyles();
  const t = useTranslations("mobilePlan");
  const [restoring, setRestoring] = useState(false);

  const restore = () => {
    setRestoring(true);
    void restoreIapPurchases(userId)
      .then((summary) => {
        switch (summary) {
          case "restored":
            showToast(t("restored"), "success");
            return;
          case "ownedByAnotherAccount":
            showToast(t("ownedByAnotherAccount"));
            return;
          case "failed":
            showToast(t("restoreFailed"));
            return;
          case "nothingToRestore":
            showToast(t("nothingToRestore"));
            return;
          default: {
            const exhaustive: never = summary;
            return exhaustive;
          }
        }
      })
      .finally(() => setRestoring(false));
  };

  return (
    <View style={styles.section}>
      <SectionTitle>{t("restore.title")}</SectionTitle>
      <View style={styles.restore}>
        <Button
          variant="neutral"
          fullWidth
          disabled={restoring || busy}
          testID="plan-restore"
          onPress={restore}
        >
          {t("restore.button")}
        </Button>
        <Text style={styles.hint}>
          {lineup === "lifetimeOnly"
            ? t("restore.hintLifetimeOnly")
            : t("restore.hint")}
        </Text>
      </View>
    </View>
  );
}

/** 購入履歴（金額の列は持たない） */
function History({
  purchases,
}: {
  readonly purchases: readonly MobilePlanPurchase[];
}) {
  const styles = useStyles();
  const t = useTranslations("mobilePlan.history");
  // 領収書の在処の案内は web の購入状況と同じ文言
  const tWeb = useTranslations("mypagePlan.history");
  const format = useFormatter();
  return (
    <View style={styles.section} testID="plan-history">
      <SectionTitle>{t("title")}</SectionTitle>
      {purchases.length === 0 ? (
        <Text style={styles.hint}>{t("empty")}</Text>
      ) : (
        <DataTable
          columns={[
            { label: t("date"), flex: 1.3 },
            { label: t("item"), flex: 1.1 },
            { label: t("provider"), flex: 1.1 },
            { label: t("state"), align: "center" },
          ]}
          rows={purchases.map((purchase) => [
            format.dateTime(new Date(purchase.createdAt), {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }),
            t(`kind.${purchase.kind}`),
            // providers.stripe / providers.apple / providers.google
            t(`providers.${purchase.provider}`),
            t(`states.${purchase.state}`),
          ])}
        />
      )}
      {/* 領収書の在処（App Store の購入履歴）の案内は App Store で売るビルドだけ。
          Google Play の領収書の案内は実物の Play の挙動に合わせて後で書く */}
      {IAP_STORE === "apple" &&
        purchases.some(
          (purchase) => purchase.provider === PurchaseProvider.Apple,
        ) && <Text style={styles.hint}>{tWeb("receiptHintApple")}</Text>}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    card: {
      ...panelFrameStyle(colors),
      gap: 8,
      padding: 16,
    },
    notice: {
      ...panelFrameStyle(colors),
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 16,
      backgroundColor: colors.brandSubtle,
    },
    noticeText: {
      flex: 1,
      fontSize: 15,
      lineHeight: 23,
      fontWeight: "600",
      color: colors.brandSubtleForeground,
    },
    statusHeadingRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 8,
    },
    statusHeading: {
      flexShrink: 1,
      fontSize: 18,
      lineHeight: 26,
      fontWeight: "700",
      color: colors.surface900,
    },
    offers: {
      gap: 12,
    },
    offerTitle: {
      fontSize: 17,
      lineHeight: 25,
      fontWeight: "700",
      color: colors.surface900,
    },
    price: {
      fontSize: 22,
      lineHeight: 30,
      fontWeight: "700",
      color: colors.surface900,
      fontVariant: ["tabular-nums"],
    },
    priceLoading: {
      alignSelf: "flex-start",
      paddingVertical: 4,
    },
    body: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.surface700,
    },
    hint: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.surface600,
    },
    notes: {
      gap: 6,
    },
    noteRow: {
      flexDirection: "row",
      gap: 4,
    },
    noteText: {
      flex: 1,
    },
    restore: {
      gap: 8,
    },
  }),
);
