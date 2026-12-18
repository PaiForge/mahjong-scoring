import { z } from "zod";
import { parseTehai } from "@mahjong-scoring/core";

import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
} from "@mahjong-scoring/features/i18n/locales";
import { extractAsin } from "@/lib/ads/amazon";
import type { StoredCopy } from "@/lib/ads/copy";
import { isAdSlot, kindForSlot, type AdSlot } from "@/lib/ads/registry";

/** 管理フォームから受け取る広告の入力値 */
/** 言語ごとの文（言語コード → 文）。言語の数と 1 つの文の長さに天井を置く */
const copyInputSchema = z.record(z.string().max(20), z.string().max(10_000));

/**
 * 広告の入力の形
 * 広告入力スキーマ
 *
 * Server Action の引数は外から任意の本文で呼べるので、項目の規則
 * （{@link validateAdCreative}）の前に、型どおりの形であることを確かめる。
 * 文字列でない値（`title[locale]` に入れたオブジェクト等）は `.trim()` で投げる。
 * 長さの天井は項目の上限（{@link AD_CREATIVE_LIMITS}）より十分大きい値で、
 * 上限そのものの検査と誤りの文言は `validateAdCreative` に任せる。
 */
const adCreativeInputSchema = z.object({
  slot: z.string().max(100),
  asin: z.string().max(10_000),
  href: z.string().max(10_000),
  isActive: z.boolean(),
  icon: z.string().max(1000),
  imageUrl: z.string().max(10_000),
  imageAlt: z.string().max(10_000),
  hand: z.string().max(1000),
  title: copyInputSchema,
  description: copyInputSchema,
});

/**
 * Server Action の引数を広告の入力として読む。形が違えば undefined
 * 広告入力の読み取り
 */
export function parseAdCreativeInput(
  data: unknown,
): AdCreativeInput | undefined {
  const parsed = adCreativeInputSchema.safeParse(data);
  return parsed.success ? parsed.data : undefined;
}

export interface AdCreativeInput {
  readonly slot: string;
  /**
   * Amazon の商品の ASIN（商品ページの URL を貼ってもよい）。空文字は
   * 「ASIN で指さない」で、そのときは `href` を使う
   */
  readonly asin: string;
  /** 遷移先の URL。ASIN を指定したときは使わない */
  readonly href: string;
  readonly isActive: boolean;
  /** 絵文字。空文字は「無し」 */
  readonly icon: string;
  /** 画像の公開 URL（/api/admin/ads/image の戻り値）。空文字は「無し」 */
  readonly imageUrl: string;
  readonly imageAlt: string;
  /** カードの帯に並べる手牌（MPSZ 表記）。空文字は「無し」 */
  readonly hand: string;
  /** ロケール → タイトル。空文字は「そのロケールでは書かない」 */
  readonly title: Readonly<Record<string, string>>;
  /** ロケール → 説明。空文字は「そのロケールでは書かない」 */
  readonly description: Readonly<Record<string, string>>;
}

/** 広告入力のバリデーションエラー（admin.ads の i18n キー） */
export type AdCreativeValidationError =
  | "errorSlotInvalid"
  | "errorHrefInvalid"
  | "errorAsinInvalid"
  | "errorVisualRequired"
  | "errorIconTooLong"
  | "errorImageInvalid"
  | "errorImageAltRequired"
  | "errorHandInvalid"
  | "errorHandNotForRow"
  | "errorTitleRequired"
  | "errorCopyTooLong";

/**
 * 各フィールドの最大長。入力欄の `maxLength` もここから引く
 * （DB の varchar と一致させる）。
 */
export const AD_CREATIVE_LIMITS = {
  href: 2048,
  icon: 16,
  imageAlt: 255,
  hand: 64,
  title: 255,
  description: 1000,
} as const;

/** 検証を通った入力。空文字を undefined に、文言をロケールごとの形にしたもの */
export interface ValidAdCreative {
  readonly slot: string;
  /** ASIN と URL はどちらか一方だけが入る（DB の `ad_creatives_chk_one_link`） */
  readonly asin: string | undefined;
  readonly href: string | undefined;
  readonly isActive: boolean;
  readonly icon: string | undefined;
  readonly imageUrl: string | undefined;
  readonly imageAlt: string | undefined;
  readonly hand: string | undefined;
  readonly copy: {
    readonly title: StoredCopy;
    readonly description: StoredCopy;
  };
}

/**
 * 遷移先が保存できる URL か（https・長さ上限）。前後の空白は呼び出し側で除く。
 * 1 件の保存（{@link validateAdCreative}）とタイトル単位の一括更新が共有する
 */
export function isValidAdHref(href: string): boolean {
  return href.length <= AD_CREATIVE_LIMITS.href && isHttpsUrl(href);
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * 画像 URL が ad-creatives バケットの WebP か。
 *
 * 画像は `next/image` で描画し、`next.config.ts` の remotePatterns は
 * このバケットの `<uuid>.webp` しか通さない。別の URL を保存できると、
 * 保存は通って公開ページの描画で落ちる。
 */
function isAdImageUrl(value: string, imageUrlPrefix: string): boolean {
  if (!value.startsWith(imageUrlPrefix)) return false;
  return /^[0-9a-f-]+\.webp$/.test(value.slice(imageUrlPrefix.length));
}

/** 帯に並べられる手牌の枚数の上限（ツモ後の 14 枚） */
const MAX_HAND_TILES = 14;

/**
 * 手牌の表記が帯に並べられるものか。
 * 広告手牌検証
 *
 * 表記は Extended MPSZ 2.0。帯は純手牌を 1 列に並べるだけなので、面子
 * ブロック（副露 `[...]`・加槓 `{...}`・暗槓 `(...)`）は受け付けない —
 * 表記が通っても描画で落ちる部分を保存させない。赤 5（`0m` 等）も
 * 受け付けない。赤 5 の牌画像を持たず、帯には普通の 5 として並んでしまう
 * （入力した表記と画面が食い違う）ため。
 *
 * 表記は入力のまま保存し、正規形（`formatMpsz`）には揃えない。帯は表記の
 * 順に牌を並べるので、揃えると管理者が決めた並びが変わる。
 */
function isValidAdHand(value: string): boolean {
  if (value.length > AD_CREATIVE_LIMITS.hand) return false;
  if (value.includes("0")) return false;
  const tehai = parseTehai(value);
  return (
    tehai !== undefined &&
    tehai.exposed.length === 0 &&
    tehai.closed.length > 0 &&
    tehai.closed.length <= MAX_HAND_TILES
  );
}

function toStoredCopy(
  values: Readonly<Record<string, string>>,
  maxLength: number,
): StoredCopy | "tooLong" {
  const stored: StoredCopy = {};
  for (const locale of SUPPORTED_LOCALES) {
    const value = (values[locale] ?? "").trim();
    if (value.length > maxLength) return "tooLong";
    if (value.length > 0) stored[locale] = value;
  }
  return stored;
}

/**
 * 広告入力のバリデーション
 * 広告入力検証
 *
 * DB の CHECK（絵文字・画像・手牌のどれかを持つ・代替テキストは画像と対・
 * 既定ロケールのタイトル必須）を保存前に i18n キーのエラーとして返す。
 * 画像には代替テキストを必須にする（DB は画像なしの代替テキストを禁じる
 * だけで、逆は許す）。書影を読めない人に広告の中身が伝わらなくなるため。
 *
 * 手牌はカード型（`native_card`）のスロットだけが受け付ける。行型には帯を
 * 置く場所が無く、保存しても画面に出ない。行型は絵文字か画像を必須にする。
 *
 * リンクは ASIN か URL のどちらか一方。ASIN が入っていればそちらを使い、
 * URL は保存しない（リンクはトラッキング ID と組み立てる、`resolveAdHref`）。
 * ASIN の欄には Amazon の商品ページの URL を貼ってもよく、そこから ASIN を
 * 取り出す。
 *
 * 遷移先は https に限る。Amazon のリンクはすべて https で、`javascript:` 等を
 * 公開ページのリンクに流さないため。
 *
 * @param imageUrlPrefix ad-creatives バケットの公開 URL の接頭辞
 *   （`<Supabase URL>/storage/v1/object/public/ad-creatives/`）
 */
export function validateAdCreative(
  data: AdCreativeInput,
  imageUrlPrefix: string,
): Validation<ValidAdCreative> {
  const { slot } = data;
  if (!isAdSlot(slot)) return { ok: false, error: "errorSlotInvalid" };
  const link = validateLink(data);
  if (!link.ok) return link;
  const visual = validateVisual(data, slot, imageUrlPrefix);
  if (!visual.ok) return visual;
  const copy = validateCopy(data);
  if (!copy.ok) return copy;
  return {
    ok: true,
    value: {
      slot,
      ...link.value,
      isActive: data.isActive,
      ...visual.value,
      copy: copy.value,
    },
  };
}

/** 検証の結果。失敗は i18n キーのエラーで返す */
type Validation<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AdCreativeValidationError };

function invalid(error: AdCreativeValidationError): Validation<never> {
  return { ok: false, error };
}

/**
 * リンク（ASIN か URL のどちらか一方）
 * 広告リンク検証
 */
function validateLink(
  data: AdCreativeInput,
): Validation<Pick<ValidAdCreative, "asin" | "href">> {
  const asinInput = data.asin.trim();
  const asin = asinInput === "" ? undefined : extractAsin(asinInput);
  if (asinInput !== "" && asin === undefined)
    return invalid("errorAsinInvalid");
  const href = asin === undefined ? data.href.trim() : undefined;
  if (href !== undefined && !isValidAdHref(href)) {
    return invalid("errorHrefInvalid");
  }
  return { ok: true, value: { asin, href } };
}

/**
 * 見た目（絵文字・画像と代替テキスト・手牌）。どれか 1 つは要る
 * 広告の見た目検証
 */
function validateVisual(
  data: AdCreativeInput,
  slot: AdSlot,
  imageUrlPrefix: string,
): Validation<
  Pick<ValidAdCreative, "icon" | "imageUrl" | "imageAlt" | "hand">
> {
  const icon = data.icon.trim();
  const imageUrl = data.imageUrl.trim();
  const imageAlt = data.imageAlt.trim();
  const hand = data.hand.trim();
  if (hand !== "" && kindForSlot(slot) !== "native_card") {
    return invalid("errorHandNotForRow");
  }
  if (icon === "" && imageUrl === "" && hand === "") {
    return invalid("errorVisualRequired");
  }
  if (hand !== "" && !isValidAdHand(hand)) return invalid("errorHandInvalid");
  if (icon.length > AD_CREATIVE_LIMITS.icon) return invalid("errorIconTooLong");
  if (imageUrl !== "" && !isAdImageUrl(imageUrl, imageUrlPrefix)) {
    return invalid("errorImageInvalid");
  }
  if (
    imageUrl !== "" &&
    (imageAlt === "" || imageAlt.length > AD_CREATIVE_LIMITS.imageAlt)
  ) {
    return invalid("errorImageAltRequired");
  }
  return {
    ok: true,
    value: {
      icon: icon === "" ? undefined : icon,
      imageUrl: imageUrl === "" ? undefined : imageUrl,
      imageAlt: imageUrl === "" ? undefined : imageAlt,
      hand: hand === "" ? undefined : hand,
    },
  };
}

/**
 * 文言（ロケールごとのタイトルと説明。既定ロケールのタイトルは必須）
 * 広告文言検証
 */
function validateCopy(
  data: AdCreativeInput,
): Validation<ValidAdCreative["copy"]> {
  const title = toStoredCopy(data.title, AD_CREATIVE_LIMITS.title);
  const description = toStoredCopy(
    data.description,
    AD_CREATIVE_LIMITS.description,
  );
  if (title === "tooLong" || description === "tooLong") {
    return invalid("errorCopyTooLong");
  }
  if (title[DEFAULT_LOCALE] === undefined) return invalid("errorTitleRequired");
  return { ok: true, value: { title, description } };
}
