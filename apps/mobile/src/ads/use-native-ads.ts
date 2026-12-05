import { useEffect, useState } from "react";
import {
  nativeAdsApiPath,
  type MobileAdSlot,
  type NativeAdView,
} from "@mahjong-scoring/features/ads/native-ad";
import { parseNativeAdsResponse } from "@mahjong-scoring/features/ads/parse-native-ads-response";

import { useAppLocale } from "../lib/use-app-locale";
import { DEFAULT_LOCALE } from "@mahjong-scoring/features/i18n/locales";

import { readPublicMobileApi } from "../auth/read-public-mobile-api";

/**
 * スロットの広告の読み込みの状態
 * 広告の読み込み状態
 *
 * `loading` は日本語で、このスロットをまだ一度も読めていない間だけ。英語
 * （広告を配らない）・読み終えた・失敗したときは `loaded`（失敗は空）。
 */
export type NativeAdsState =
  | { readonly kind: "loading" }
  | { readonly kind: "loaded"; readonly ads: readonly NativeAdView[] };

const LOADING: NativeAdsState = { kind: "loading" };
const NO_ADS: NativeAdsState = { kind: "loaded", ads: [] };

/**
 * 読み込み中の 1 枠を表す印
 * 広告の読み込み中の印
 *
 * {@link useNativeAds} が読み込み中に配列の先頭へ置き、`NativeAdRow` /
 * `NativeAdCard` がこれを受け取るとその形のスケルトンを描く。広告を置く画面は
 * 「配列の要素があれば広告の部品を描く」だけで、読み込み中の分岐を画面ごとに
 * 書かずに済む（広告を置く画面は 10 を超え、分岐を写すと漏れる）。
 * 部品は中身を見ずに {@link isNativeAdPlaceholder}（同一性）で見分ける。
 */
export const NATIVE_AD_PLACEHOLDER: NativeAdView = {
  id: "native-ad-loading",
  kind: "native_row",
  href: "",
  icon: undefined,
  imageUrl: undefined,
  imageAlt: "",
  hand: undefined,
  title: "",
  description: undefined,
};

/** 読み込み中の印か（{@link NATIVE_AD_PLACEHOLDER}） */
export function isNativeAdPlaceholder(creative: NativeAdView): boolean {
  return creative === NATIVE_AD_PLACEHOLDER;
}

/**
 * 読めたスロットの広告。アプリが起動している間だけ持つ
 *
 * 同じ画面へ戻ったとき（練習の説明 → 解答 → 結果 → 説明 等）にスケルトンを
 * 挟まず前回の広告をすぐ出すため。開くたびに読み直しは続け、届いたら
 * 差し替える — 管理画面での変更は次に画面を開いたときに届く（従来どおり）。
 * 空の応答も覚える（空のスロットへ戻るたびにスケルトンが出て消えないよう）。
 * 失敗は覚えない。
 */
const adsCache = new Map<MobileAdSlot, readonly NativeAdView[]>();

/** テスト用。起動中のキャッシュを空にする */
export function clearNativeAdsCacheForTest(): void {
  adsCache.clear();
}

/**
 * スロットの広告を web の広告配信 API から読み、読み込み中かどうかを添えて返す
 * 広告取得状態フック
 *
 * 読むのは画面を開いたときに 1 回だけ。前に読めたスロットはその結果をすぐ
 * `loaded` で返し、裏で読み直す。失敗したとき・形が合わないときは前回の
 * 結果（無ければ空）— web と同じく、広告の失敗で画面を落とさない。広告は web の
 * 広告配信 API（`/api/ads/<スロット>`）から読み、スロットは `MOBILE_AD_SLOTS` で
 * web とは別に持つ（成果をトラッキング ID で分けるため。web に広告の置き場所を
 * 足したら、アプリに同じ画面があればこちらにも足す）。返すのは
 * 画面に出す分（スロットの枠数まで、並び順どおり）。
 * 日本語の書籍広告は英語の利用者には配らない。web と同じく、日本語以外では
 * API も呼ばず空の `loaded` を返す（スケルトンも出さない）。英語向け広告を
 * 提供する際は配信側の言語管理が必要。
 */
export function useNativeAdsState(slot: MobileAdSlot): NativeAdsState {
  const locale = useAppLocale();
  const enabled = locale === DEFAULT_LOCALE;
  const [read, setRead] = useState<
    | { readonly slot: MobileAdSlot; readonly ads: readonly NativeAdView[] }
    | undefined
  >(undefined);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void readPublicMobileApi(nativeAdsApiPath(slot), parseNativeAdsResponse, {
      signal: controller.signal,
    }).then((parsed) => {
      // 画面を離れた・スロットが変わった後の結果は捨てる
      if (controller.signal.aborted) return;
      if (parsed !== undefined) adsCache.set(slot, parsed.ads);
      // 通信できない・形が合わないときは前回の結果か空で、広告を出さないだけでよい
      setRead({ slot, ads: parsed?.ads ?? adsCache.get(slot) ?? [] });
    });
    return () => controller.abort();
  }, [slot, enabled]);

  return resolveNativeAdsState({
    enabled,
    slot,
    read,
    cached: adsCache.get(slot),
  });
}

/**
 * フックの持つ材料から返す状態を決める（純粋関数）
 * 広告の状態の決定
 *
 * このフックの呼び出しで読んだ結果（同じスロットの分だけ）→ 前回までの
 * キャッシュ → 読み込み中、の順に採る。
 */
export function resolveNativeAdsState({
  enabled,
  slot,
  read,
  cached,
}: {
  readonly enabled: boolean;
  readonly slot: MobileAdSlot;
  readonly read:
    | { readonly slot: MobileAdSlot; readonly ads: readonly NativeAdView[] }
    | undefined;
  readonly cached: readonly NativeAdView[] | undefined;
}): NativeAdsState {
  if (!enabled) return NO_ADS;
  if (read?.slot === slot) return { kind: "loaded", ads: read.ads };
  if (cached !== undefined) return { kind: "loaded", ads: cached };
  return LOADING;
}

/**
 * スロットの広告を読む。読み込み中は 1 枠ぶんの印を返す
 * 広告取得フック
 *
 * 読み込み中は {@link NATIVE_AD_PLACEHOLDER} を 1 つだけ入れた配列を返し、
 * 画面がそれを `NativeAdRow` / `NativeAdCard` に渡すと、その部品が広告 1 枚と
 * 同じ大きさのスケルトンを描く。読み終えたら広告（無ければ空配列で、何も
 * 描かない）。状態そのものが要るときは {@link useNativeAdsState}。
 *
 * @design 読み込み中に 1 枠ぶんの場所を取る
 *
 * 以前は読み終えるまで空配列で、届いた広告（行で 56〜64pt、カードで 100pt 前後）が
 * 画面の途中に現れて下の本文を押し下げていた。スロットはふつう埋まっている
 * （管理画面で掲載を切らない限り）ので、読み込み中に 1 枠ぶんを取っておけば
 * ほとんどの場合ずれは起きない。
 *
 * 受け入れたずれ: スロットが空・読み込みに失敗したときはスケルトンが消えて
 * 下が詰まる。枠数が 2 以上のスロット（目次・用語集・役一覧・ランキング）は
 * 先頭の 1 枠だけを取り、2 枠目からは届いてから現れる — 2 枠目以降は一覧の
 * 下の方にあり、開いた直後の画面に入らないことが多い。前に読めたスロットは
 * キャッシュからすぐ描くので、戻ってきた画面ではどちらも起きない。
 */
export function useNativeAds(slot: MobileAdSlot): readonly NativeAdView[] {
  const state = useNativeAdsState(slot);
  return state.kind === "loading" ? [NATIVE_AD_PLACEHOLDER] : state.ads;
}
