"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/app/_contexts/auth-context";
import { dispatchNotificationsRead } from "@/lib/notifications/read-event";

import { markAnnouncementReadAction } from "../_actions/mark-announcement-read";

/**
 * お知らせの詳細を開いた会員の未読を消す（何も描かない）
 * お知らせ既読化
 *
 * 通知の行を押したときではなく詳細を開いたときに消す。ホームの一覧や共有された
 * URL から開いても、読んだことに変わりは無いため。
 *
 * 詳細ページは誰が見ても同じ出力（ISR）なので、誰が読んだかはブラウザから送る。
 * 送るのはプロフィールのある会員だけ（ゲスト・仮登録には通知が無い）。
 *
 * 未読だったときだけ、ベルの件数を取り直し、`router.refresh()` で通知ページの
 * 手元のキャッシュを捨てる — 捨てないと「戻る」で戻った一覧に点が残る。失敗は
 * 伝えない（読むことを妨げず、次に開いたときにまた消せる）。
 */
export function MarkAnnouncementRead({ slug }: { readonly slug: string }) {
  const { profile } = useAuth();
  const router = useRouter();
  const isMember = profile !== undefined;

  useEffect(() => {
    if (!isMember) return;
    markAnnouncementReadAction(slug).then(
      (result) => {
        if (!("success" in result) || !result.marked) return;
        dispatchNotificationsRead();
        router.refresh();
      },
      () => undefined,
    );
  }, [isMember, router, slug]);

  return undefined;
}
