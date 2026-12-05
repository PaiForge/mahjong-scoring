import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import { useNavigation, useRoute } from "expo-router";

/** `Screen` が子孫へ配る、読み直しの登録口 */
export interface ScreenRefreshRegistry {
  readonly set: (id: string, refresh: () => Promise<void>) => void;
  readonly remove: (id: string) => void;
}

/** 最寄りの `Screen` の登録口（`Screen` の外では無い） */
export const ScreenRefreshContext = createContext<
  ScreenRefreshRegistry | undefined
>(undefined);

/**
 * 最寄りの `Screen` を「引っ張って更新」できるようにする
 * 引っ張って更新
 *
 * サーバーの値を出す画面（マイページ・マイレコード・ランキングでの順位・お知らせ・
 * 通知・プラン）で、材料を読む部品が自分の読み直しを登録する。本文を下へ引くと
 * `Screen` が登録された読み直しをすべて呼び、終わるまで OS の更新の印を出す。
 * 1 つも登録されていない画面は引いても何も出ない。
 *
 * 画面は表示のたびに読み直している（`useFocusRead`）ので、これは同じ画面に
 * 居たまま新しくするための操作。スマホアプリでは一覧を新しくしたいときに
 * まず試す操作で、無いと「更新できない画面」に見える。
 *
 * サーバーから読む画面を足したら、その材料を読む部品で登録する
 * （`useFocusRead` の `reload` をそのまま渡せる）。
 *
 * 登録口を Context で配るのは、`Screen` を描く部品と材料を読む部品が別だから
 * （読む部品は `Screen` の子。ヘッダーのボタンの `HeaderIconButton` と同じ形）。
 *
 * @param reload 読み直し。読み終えたら（成功でも失敗でも）解決する Promise を返す
 */
export function usePullToRefresh(reload: () => Promise<void>): void {
  const registry = use(ScreenRefreshContext);
  const id = useId();
  const reloadRef = useRef(reload);
  useLayoutEffect(() => {
    reloadRef.current = reload;
  });
  useLayoutEffect(() => {
    if (registry === undefined) return;
    registry.set(id, () => reloadRef.current());
    return () => registry.remove(id);
  }, [registry, id]);
}

/** ここで使う navigation の形（native-stack の画面の出入りの知らせ） */
interface TransitionEndNavigation {
  addListener(
    type: "transitionEnd",
    listener: (event: {
      readonly data?: { readonly closing?: boolean };
    }) => void,
  ): () => void;
}

/** 出終わった画面（route の key）。`Screen` を描き直しても覚えておく */
const appearedRouteKeys = new Set<string>();

/**
 * 画面が出終わったか（`Screen` が引っ張って更新の印を付けてよいか）
 * 更新の印の付け時
 *
 * iOS 26.5 では、シート（`presentation: "modal"` 等）の提示のアニメーションの途中で
 * 本文の `ScrollView` に `RefreshControl` を足すと（RN はそこで `UIScrollView` の
 * `refreshControl` を差し替える）、UIKit がシートに付けた角丸のアニメーションの完了が
 * 届かず、シートは動いている途中の扱いのまま残る。UIKit は動いている view へのタッチを
 * 止めるので、シートの中はスクロールも × も効かず、タッチは裏の暗幕が受ける。
 * マイページは本文の読み込み（`SignedInMypage`）が提示の途中で読み直しを登録するので、
 * 開くたびに半分ほどの割合で固まった。iOS 27 と、提示が終わってから足したときは起きない。
 *
 * そこで iOS では、画面が出終わる（native-stack の `transitionEnd`。UIKit の
 * viewDidAppear で、シートでは提示が終わった後）まで印を付けない。読み直しの登録は
 * 待たずに受け付け、出終わった時点で登録があれば印を付ける。
 *
 * 出終わった画面は route の key で覚える。ログインの状態で `Screen` ごと描き直す画面
 * （本日の問題）は、出終わった後に新しい `Screen` が描かれ、その `Screen` には
 * `transitionEnd` がもう届かないため。
 *
 * 採らなかった案:
 * - 引っ張って更新を持つ画面が `Screen` に宣言し、最初の描画から印を付ける — 足すのが
 *   最初の描画なら固まらないが、登録はログイン中の部品だけが行うので、ゲストにも
 *   何も読み直さない引っ張りが出る
 * - 時間で待つ — 提示の長さは OS と端末で変わり、待ちが足りない端末で固まる
 */
export function useRefreshControlReady(): boolean {
  const navigation = useNavigation<TransitionEndNavigation>();
  const { key } = useRoute();
  const [ready, setReady] = useState(
    () => Platform.OS !== "ios" || appearedRouteKeys.has(key),
  );
  useLayoutEffect(() => {
    if (ready) return;
    return navigation.addListener("transitionEnd", (event) => {
      if (event.data?.closing === true) return;
      appearedRouteKeys.add(key);
      setReady(true);
    });
  }, [navigation, key, ready]);
  return ready;
}
