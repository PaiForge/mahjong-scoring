import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";

import { refreshAccount, useAuth } from "../auth/use-auth";
import { LoadingIndicator } from "../components/load-state";
import { TextLink } from "../components/text-link";
import { RecordCtaCard } from "../home/record-cta-card";
import { BanNotice } from "./ban-notice";
import { themed } from "../lib/use-theme";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * マイページの各画面の入口の振り分け
 * マイページゲート
 *
 * マイページ（トップ・マイレコード）は記録が残る人（ログイン中でユーザー名を
 * 決めた人）のもの。web はそれ以外の人を開かせないが、アプリはホームの
 * ヘッダーから誰でも押せる入口を置くので、ゲストとユーザー名を決めていない
 * 人には記録の案内（ホームと同じ `RecordCtaCard`）を中身の代わりに出す。
 * `preview`（登録すると並ぶ中身の見本）を渡すと、見本を淡く描いてその上に
 * 案内を重ねる（{@link RecordCta}）。
 *
 * ログインの状態・アカウントを読んでいる間は `loading`（既定は回るアイコン）を
 * 出す。下に節が続く画面（マイページのトップ）は中身と同じ高さのスケルトンを
 * 渡し、続く画面の読み込みでも同じものを出して、回るアイコン → スケルトン →
 * 中身と 2 回入れ替わらないようにする。
 *
 * 記録が残る人にだけ `children` を呼ぶ。ユーザーが変わったら前のユーザーの
 * 値を持ち越さないよう、userId を key にして描き直す。
 */
export function MypageGate({
  preview,
  loading = <LoadingIndicator />,
  children,
}: {
  /** 記録が残らない人に、記録の案内を重ねて見せる中身の見本 */
  readonly preview?: ReactNode;
  /** ログインの状態・アカウントを読んでいる間に出すもの */
  readonly loading?: ReactNode;
  readonly children: (userId: string) => ReactNode;
}) {
  const styles = useStyles();
  const { status, user, account, accountError } = useAuth();
  if (status === "signedOut") return <RecordCta preview={preview} />;
  if (status !== "signedIn" || user === undefined) return loading;
  if (account === undefined) {
    return accountError === undefined ? (
      loading
    ) : (
      <AccountLoadFailed banned={accountError === "banned"} />
    );
  }
  if (account.profile === null) return <RecordCta preview={preview} />;
  return (
    <View key={user.id} style={styles.content}>
      {children(user.id)}
    </View>
  );
}

/**
 * 記録の案内。見本が渡されていれば、淡く描いた見本の上に重ねる
 *
 * 見本の上に重ねるのは、会員だけが持つ中身（見出し・アクティビティ）に
 * 鍵が掛かっていることを、その場所で見せるため。案内を見本の上に別の段として
 * 置くと、画面の先頭が案内のカードになり、登録した後に見る並び（見出しが先頭）と
 * 食い違ううえ、カードが説明している見本より重く見える。重ねれば読むものは
 * カードだけで、周りの見本が登録すると並ぶものを見せる。
 *
 * カードは見本の下端に寄せる（アクティビティの棒の上）。中央に置くと
 * 見出しの段級位と名前を隠し、何の画面かが分からなくなる。端から少し内側に
 * 置き、ページの段の 1 つではなく上に載ったものと読ませる。
 *
 * 枠の高さの下限はカードの高さ: OS の文字を大きくするとカードが見本より高くなり、
 * 絶対配置のカードが下の行に食い込む。測ったカードの高さを `minHeight` にする。
 * 測るまでは見本の高さで決まり、ふつうの文字の大きさではそれより高いので、
 * 測り終えても何も動かない。
 *
 * 見本は押せず（`pointerEvents`）、読み上げにも載せない（値は架空）。読み上げが
 * 届くのはカードだけ。`pointerEvents` は固定の値で、切り替えない（`Modal` を
 * 含む木の祖先で切り替えると iOS で提示に失敗する。`apps/mobile/CLAUDE.md`）。
 */
function RecordCta({ preview }: { readonly preview: ReactNode }) {
  const styles = useStyles();
  const [ctaHeight, setCtaHeight] = useState(0);
  if (preview === undefined) return <RecordCtaCard placement="mypage" />;
  return (
    <View
      testID="mypage-preview-overlay"
      style={[styles.overlaid, { minHeight: ctaHeight + CTA_INSET }]}
    >
      <View
        testID="mypage-preview"
        style={styles.preview}
        pointerEvents="none"
        {...hiddenFromAccessibility()}
      >
        {preview}
      </View>
      <View style={styles.ctaLayer} pointerEvents="box-none">
        <View onLayout={(e) => setCtaHeight(e.nativeEvent.layout.height)}>
          <RecordCtaCard placement="mypage" />
        </View>
      </View>
    </View>
  );
}

/**
 * アカウント状態を読めなかったとき。BAN 中は停止の知らせ（理由つき。ログアウトと
 * 退会はマイページの下のアカウントの行から）
 */
function AccountLoadFailed({ banned }: { readonly banned: boolean }) {
  const t = useTranslations("settings.account");
  if (banned) return <BanNotice />;
  return (
    <MypageLoadFailed
      message={t("loadFailed")}
      onRetry={() => void refreshAccount()}
    />
  );
}

/**
 * 読み込めなかったとき（マイページの各画面で共通）
 *
 * @param onRetry - 渡すと「もう一度読み込む」を出す
 */
export function MypageLoadFailed({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry?: () => void;
}) {
  const styles = useStyles();
  const t = useTranslations("mypage");
  return (
    <View style={styles.failed}>
      <Text style={styles.failedText}>{message}</Text>
      {onRetry !== undefined && (
        <TextLink onPress={onRetry}>{t("retry")}</TextLink>
      )}
    </View>
  );
}

/** 重ねた案内と見本の端との間 */
const CTA_INSET = 16;

const useStyles = themed((colors) =>
  StyleSheet.create({
    // 画面の本文と同じ間隔で子を並べる（Screen の contentStyle の gap が
    // この View の中には効かないため）
    content: {
      gap: 32,
    },
    overlaid: {
      overflow: "hidden",
    },
    // 本物の中身と同じ間隔で並べ、淡くして見本だと分かるようにする
    preview: {
      gap: 32,
      opacity: 0.4,
    },
    ctaLayer: {
      ...StyleSheet.absoluteFill,
      justifyContent: "flex-end",
      paddingHorizontal: CTA_INSET,
      paddingBottom: CTA_INSET,
    },
    failed: {
      alignItems: "flex-start",
      gap: 4,
    },
    failedText: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.destructiveStrong,
    },
  }),
);
