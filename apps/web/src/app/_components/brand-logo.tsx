"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

/**
 * ブランドロゴ
 *
 * @description
 * サイズバリアント別のロゴタイプ（文字＋シンボルマーク）。
 *
 * @remarks
 * シンボルマークはサイト共通の `public/logo.png`（初心者マークを載せた麻雀牌）。
 * ファビコン・アプリアイコン・OGP も同じ 1 枚から生成しているので、ロゴを
 * 差し替えるときはここではなく `public/logo.png` を置き換えて
 * `pnpm icons:generate` と `pnpm og:generate` を回す。
 *
 * 以前は一索の線画を併置していたが、24〜32px では線が潰れて
 * ナビゲーションの中で図版が形を保てず、置くほど画面が散らかったため、
 * いったん文字だけにして初心者マークの絵文字を添えていた。現在のマークが
 * 同じ寸法で成立するのは、細部を持たない塗りの図形（二色の若葉と牌の緑の
 * 小口）だけで輪郭が読めるため。線画に差し替えると同じ理由で潰れる。
 *
 * 装飾なので読み上げ対象外（`alt=""`）。文字側がサイト名を読み上げる。
 *
 * ダークでは画像を `brightness(.85)` で落とす。そのままだと牌の白い面が紺の地
 * （`bg-card` #131c2e）で文字より明るく、視線がマークに取られる。0.85 で面の
 * 重さが灰色の文字（`surface-500`）と並ぶ。0.8 を下回ると若葉の黄が濁る。
 * ダーク用の別画像は持たない — 一律に落としても若葉の二色が保てるので、
 * 画像を 2 枚にしてファビコン等との同期を増やすほどの差が無い。iOS のダーク用
 * アイコン（`apps/mobile/assets/icon-dark.png`）も同じ値で作っている。
 */

interface BrandLogoProps {
  /** ロゴの表示サイズ */
  readonly size: "sm" | "md" | "lg";
  /**
   * スマホの幅（sm 未満）でマークを隠し、横に置くもの（ヘッダーの「三麻」の札）の
   * 場所を空けるか
   */
  readonly compactOnPhone?: boolean;
}

/**
 * サイズ別の文字サイズ
 *
 * `md`（ヘッダー）だけ狭い画面で 1〜2 段落とす。ロゴは
 * `whitespace-nowrap` で縮まないため、320px 幅では右端のログイン導線と
 * 重なって字が読めなくなっていた（実測: 左のロゴ群が 185px 必要なのに
 * 156px しか無い）。375px 以上のいまどきの端末は text-lg のまま。
 */
const SIZE_CLASS = {
  sm: "text-sm",
  md: "text-sm min-[361px]:text-base min-[376px]:text-lg",
  lg: "text-xl",
} as const;

/**
 * マークを隠す幅（320px 級の端末）
 *
 * 文字を落とすだけでは 320px でログイン導線との間が 1px しか空かない。
 * さらに字を小さくするより、装飾であるマーク（`alt=""`）を先に降ろす —
 * サイト名が読めることの方が優先される。
 */
const MARK_HIDDEN_CLASS = "max-[340px]:hidden";

/**
 * next/image に渡す基準の描画幅（px）。
 *
 * 実際の寸法は文字サイズに追従する `h-[1.6em]` で決まる（sm の 14px で約
 * 22px、lg の 20px で約 32px）。この値は最適化された画像を何 px 幅で
 * 生成するかを Next に伝えるためだけのもので、最大の lg に合わせてある。
 * 元画像は 512px あるが、配信されるのはここから導かれた小さい版だけ。
 *
 * 1.6em は文字の太さと図版の重さを揃えた値。牌が傾いているぶん、正方の
 * ボックスに対して実際に色が乗る面積が小さく、文字と同じ 1em 前後では
 * 添え物に見える。
 */
const MARK_BASE_PX = 32;

export function BrandLogo({ size, compactOnPhone = false }: BrandLogoProps) {
  const t = useTranslations("nav");

  return (
    // brandMahjong + brandScoring を連結するとサイト名（metadata.siteName）と一致する。
    // ロゴの二色配色のために分割しているだけなので、サイト名変更時は両者を揃えること。
    <span
      className={`${SIZE_CLASS[size]} inline-flex items-center font-bold whitespace-nowrap`}
    >
      {/* ダークではロゴの緑を明るい段（primary-400）にする。理由: ヘッダー・フッターの地
          （bg-card #131c2e）に対して primary-700 は 2.46:1 で読めず、primary-400 は 6.26:1
          （4.5:1 以上で最も濃い段。primary-500 は 4.13:1 で届かない）。ライトは primary-700 のまま */}
      <span className="text-primary-700 dark:text-primary-400">
        {t("brandMahjong")}
      </span>
      <span className="text-surface-500">{t("brandScoring")}</span>
      <Image
        src="/logo.png"
        alt=""
        width={MARK_BASE_PX}
        height={MARK_BASE_PX}
        // ヘッダーは初期表示に入るため遅延読み込みしない。フッターも同じ URL を
        // 指すので、2 か所に置いてもリクエストは 1 本で済む。
        // eager の画像には React 19 が `<link rel="preload" as="image" imageSrcSet>`
        // を自動で出す。href を持たないこのタグ（仕様上は正しい）を Meta の
        // クローラー（meta-externalagent）が href = null → "null" の相対 URL と
        // 読み、本番ログに `/null`・`/practice/<slug>/null` への 404 が参照元
        // 1 ページにつき 1 件出る。アプリが null の URL を作っていないことは
        // 2026-10 に本番の Chrome で確認済みで、Googlebot 等は踏まないので放置する。
        // preload を外せば消えるが、得られるのはこの 404 が消えることだけ。
        loading="eager"
        className={`ml-1 h-[1.6em] w-[1.6em] dark:brightness-[.85] ${compactOnPhone ? "max-sm:hidden" : MARK_HIDDEN_CLASS}`}
      />
    </span>
  );
}
