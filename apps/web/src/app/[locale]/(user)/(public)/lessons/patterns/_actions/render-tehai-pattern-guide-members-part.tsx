"use server";

import type { ReactNode } from "react";

import { getOptionalUser } from "@/lib/auth";
import type { TehaiPatternGuideKey } from "@mahjong-scoring/features/tehai-patterns/guides";

import { PinfuKuzureFuTable } from "../pinfu-kuzure/_components/pinfu-kuzure-fu-table";
import { PinfuKuzureGuideMembersPart } from "../pinfu-kuzure/_components/pinfu-kuzure-guide-members-part";

/**
 * 会員だけに見せる部分。`page` は解説ページの後半、`digest` は答え合わせの
 * モーダルに添える要点（解説を足したら、型が全キーを要求する）
 */
const MEMBERS_PARTS: Readonly<
  Record<
    TehaiPatternGuideKey,
    { readonly page: () => ReactNode; readonly digest: () => ReactNode }
  >
> = {
  "pinfu-kuzure": {
    page: () => <PinfuKuzureGuideMembersPart />,
    digest: () => <PinfuKuzureFuTable />,
  },
};

/** 会員だけに見せる部分の出し先 */
export type TehaiPatternGuideMembersPlacement = "page" | "digest";

/**
 * 手牌パターンの解説のうち、会員だけに見せる部分を描いて返す
 * 手牌パターン解説の会員限定部分の描画
 *
 * 未ログインなら何も返さない。会員かどうかの判定はここだけが行い、クライアントの
 * 表示の分岐（`TehaiPatternGuideMembersPart`）は見た目のためのもの。引数は
 * ブラウザから来るので、知らない値にも何も返さない。
 *
 * @design ページに描いて隠さず、後から取る
 * 解説ページと答え合わせの画面は静的生成で、会員の本文を描くと未ログインの人の
 * HTML にも載る（CSS や JS で隠してもソースから読める）。未ログインの人に見せる
 * スモークの下も、本文ではなく同じ長さの埋め草（`FillerText`）を敷く。
 *
 * @design 検索エンジンにも全文を見せない
 * クローラーには未ログインの人と同じ前半だけを見せる。クローラーの判定も、
 * ペイウォールの構造化データ（`isAccessibleForFree`）も要らない — どちらも、
 * 未ログインの人に見せない本文を索引させるときのもの。
 */
export async function renderTehaiPatternGuideMembersPart(
  key: string,
  placement: string,
): Promise<ReactNode> {
  const parts = new Map(Object.entries(MEMBERS_PARTS)).get(key);
  if (parts === undefined) return undefined;
  if (placement !== "page" && placement !== "digest") return undefined;
  if (!(await getOptionalUser())) return undefined;
  return parts[placement]();
}
