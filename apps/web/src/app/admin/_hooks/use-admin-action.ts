"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

/**
 * 管理画面で Server Action を実行し、終わったら画面を読み直す
 * 管理操作実行
 *
 * 失敗はエラーキーをトーストに出し、成功なら `onSuccess` のあとに画面を読み直す。
 * 一覧へ戻るフォームは `onSuccess` の中で `router.push` する（移ってから読み直す）。
 * 広告とお知らせの、行の操作・フォームの保存・削除で共通。
 *
 * @param namespace - Action の返すエラーキーを引く辞書の名前空間
 */
export function useAdminAction(namespace: string) {
  const router = useRouter();
  const t = useTranslations(namespace);
  const [isPending, startTransition] = useTransition();

  const run = <TSuccess extends object>(
    action: () => Promise<{ readonly error: string } | TSuccess>,
    onSuccess?: (result: TSuccess) => void,
  ) => {
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        toast.error(t(result.error));
        return;
      }
      onSuccess?.(result);
      router.refresh();
    });
  };

  return { isPending, run };
}
