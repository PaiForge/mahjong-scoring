import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Share } from "react-native";
import { useTranslations } from "use-intl";
import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";

import { HeaderIconButton } from "../../components/header-action";
import { useAppLocale } from "../../lib/use-app-locale";
import { useColors } from "../../lib/use-theme";
import { resolveProblemShareUrl } from "./problem-share";

/**
 * 出している問題を共有するヘッダーのボタン（和了形・聴牌形の答え合わせ）
 * 問題共有ボタン
 *
 * 押すと URL を用意し（{@link resolveProblemShareUrl}）、OS の共有シートを開く。
 * リンクのコピー・X・LINE・メッセージ等はシートに並ぶので、web のような共有先の
 * 一覧は自分で描かない。URL を用意する間（長くて 5 秒）は記号の代わりに読み込み中の
 * 印を出し、その間に押しても重ねて発行しない。用意した URL は同じ問題の間は使い回す。
 * 問題が変わったら呼び出し側が `key` で作り直す。用意する間に次の問題へ進んだら、
 * 前の問題のシートを開かない。
 *
 * 置くのは答え合わせの間だけで、回答中の「?」と入れ替わる（ヘッダー右の
 * ボタンは 2 つまでに保たれる）。三麻の問題は URL に載せられないので、
 * 呼び出し側が置かない。
 *
 * 渡すのは URL だけで、文を添えない。iOS で文と URL を一緒に渡すと「コピー」が
 * 文ごと写す。Android は URL の欄を持たないので本文として渡す。
 *
 * @param problem 出している問題の保存要求（押したときに組み立てる）
 */
export function ProblemShareButton({
  problem,
}: {
  readonly problem: () => PracticeProblemArchiveRequest;
}) {
  const t = useTranslations("problemShare");
  const locale = useAppLocale();
  const colors = useColors();
  const [isPreparing, setIsPreparing] = useState(false);
  const isBusyRef = useRef(false);
  const urlRef = useRef<string | undefined>(undefined);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const share = async () => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    try {
      if (urlRef.current === undefined) {
        setIsPreparing(true);
        urlRef.current = await resolveProblemShareUrl(problem(), locale);
        if (!isMountedRef.current) return;
        setIsPreparing(false);
      }
      const url = urlRef.current;
      await Share.share(Platform.OS === "ios" ? { url } : { message: url });
    } catch (error) {
      // シートを閉じただけなら投げない。ここに来るのは OS が開けなかったとき
      console.warn("[problem-share] 共有シートを開けなかった", error);
    } finally {
      isBusyRef.current = false;
      if (isMountedRef.current) setIsPreparing(false);
    }
  };

  const button = {
    label: t(isPreparing ? "preparing" : "title"),
    onPress: () => void share(),
    testID: "header-share",
  };
  return isPreparing ? (
    <HeaderIconButton
      {...button}
      element={<ActivityIndicator size="small" color={colors.foreground} />}
    />
  ) : (
    <HeaderIconButton {...button} icon="share" />
  );
}
