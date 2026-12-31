"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

import type { PracticeProblemArchiveRequest } from "@mahjong-scoring/core";
import { PROBLEM_PERMALINK_API_PATH } from "@mahjong-scoring/features/practice/problem-share/mobile-api";
import { resolveProblemSharePath } from "@mahjong-scoring/features/practice/problem-share/share";
import { problemHref } from "@mahjong-scoring/features/practice/problem-permalink";
import { ShareIcon } from "@/app/[locale]/(user)/_components/icons/share-icon";
import { ReferenceLinkButton } from "@/app/[locale]/(user)/_components/reference-link-button";
import { useAuth } from "@/app/_contexts/auth-context";
import { localizedHref } from "@/i18n/public-path";
import { useSupportedLocale } from "@/i18n/use-supported-locale";

import { ProblemShareDialog } from "./problem-share-dialog";

interface ProblemShareButtonProps {
  /**
   * 出している問題の保存要求。共有を最初に開いたときに組み立てる
   * （盤面の描画ごとに直列化しないため関数で受け取る）
   */
  readonly problem: () => PracticeProblemArchiveRequest;
  /** 公開 ID が分かっている問題（問題ページ）ではその値。発行の通信をしない */
  readonly publicId?: string;
}

/** web の発行 API を呼ぶ */
function issuePermalink(
  problem: PracticeProblemArchiveRequest,
  signal: AbortSignal,
): Promise<Response> {
  return fetch(PROBLEM_PERMALINK_API_PATH, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(problem),
    signal,
  });
}

/**
 * 出している問題を共有する入口（手牌の下の「共有」）
 * 問題共有ボタン
 *
 * 和了形・聴牌形の点数計算の盤面に、答え合わせを出している間だけ置く。押すと共有の
 * シート（`ProblemShareDialog`）を開き、同時に短い URL を発行する。短い URL を
 * 得られないとき（未ログイン・上限・通信の失敗）に配る URL は
 * `resolveProblemSharePath` が決める。未ログインと分かっていれば発行を試みない。
 *
 * 発行は 1 問につき 1 回で、シートを開き直しても使い回す。問題が変わったら呼び出し側が
 * `key` で作り直す。
 *
 * @design 回答中は出さない
 * 回答欄の上の行は「ヒント」の入口が使っていて、解いている間の主役は回答欄。
 * 「この問題を人に見せたい」と思うのは答えを見た後が多い。
 *
 * @design 見出し（`PageTitle`）の右ではなく、手牌のすぐ下に置く
 * 盤面は開始時も回答のたびにも本文の先頭まで送るので、見出しは画面の外にある。
 */
export function ProblemShareButton({
  problem,
  publicId,
}: ProblemShareButtonProps) {
  const t = useTranslations("problemShare");
  const locale = useSupportedLocale();
  const { user, isLoading } = useAuth();
  const [shared, setShared] = useState<
    | {
        readonly kind: PracticeProblemArchiveRequest["kind"];
        readonly path?: string;
      }
    | undefined
  >(undefined);
  const [isOpen, setIsOpen] = useState(false);
  const isRequestedRef = useRef(false);

  const open = async () => {
    setIsOpen(true);
    if (isRequestedRef.current) return;
    isRequestedRef.current = true;
    const request = problem();
    const { kind } = request;
    if (publicId !== undefined) {
      setShared({ kind, path: problemHref(publicId) });
      return;
    }
    setShared({ kind });
    const isGuest = !isLoading && !user;
    const path = await resolveProblemSharePath(request, async (signal) =>
      isGuest ? undefined : issuePermalink(request, signal),
    );
    setShared({ kind, path });
  };

  return (
    <>
      <ReferenceLinkButton
        hitArea="row"
        icon={<ShareIcon className="size-3.5 shrink-0" />}
        label={t("button")}
        onClick={() => void open()}
      />
      {shared !== undefined && (
        <ProblemShareDialog
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          url={
            shared.path === undefined
              ? undefined
              : `${window.location.origin}${localizedHref(shared.path, locale)}`
          }
          kind={shared.kind}
        />
      )}
    </>
  );
}
