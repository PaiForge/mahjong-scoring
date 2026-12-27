"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/app/_contexts/auth-context";
import type { TehaiPatternGuideKey } from "@mahjong-scoring/features/tehai-patterns/guides";

import {
  renderTehaiPatternGuideMembersPart,
  type TehaiPatternGuideMembersPlacement,
} from "../_actions/render-tehai-pattern-guide-members-part";

/** 会員だけに見せる部分の状態 */
type MembersPartState =
  | { readonly kind: "loading" }
  | { readonly kind: "guest" }
  | { readonly kind: "failed"; readonly retry: () => void }
  | { readonly kind: "ready"; readonly content: ReactNode };

/** 取得の結果。誰の・何回目の取得かを持ち、合わなくなったら使わない */
interface Fetched {
  readonly requestId: string;
  /** 取れなかったときは undefined */
  readonly content: ReactNode;
}

/**
 * 解説の会員だけに見せる部分を、ログインを確かめてから取る
 * 会員限定部分の取得
 *
 * 未ログインならサーバーへ聞かずに `guest`。ログインしているのに本文が
 * 返らないとき（セッション切れ・認証サーバーの障害）は、登録を勧めずに `failed`。
 */
export function useTehaiPatternGuideMembersPart(
  patternKey: TehaiPatternGuideKey,
  placement: TehaiPatternGuideMembersPlacement,
): MembersPartState {
  const { user, isLoading } = useAuth();
  const userId = user?.id;
  const [attempt, setAttempt] = useState(0);
  const [fetched, setFetched] = useState<Fetched | undefined>(undefined);
  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  const requestId = `${userId}:${patternKey}:${placement}:${attempt}`;

  useEffect(() => {
    if (userId === undefined) return;
    let cancelled = false;
    const settle = (content: ReactNode) => {
      if (!cancelled) setFetched({ requestId, content });
    };
    renderTehaiPatternGuideMembersPart(patternKey, placement).then(settle, () =>
      settle(undefined),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, patternKey, placement, requestId]);

  if (userId === undefined) return { kind: isLoading ? "loading" : "guest" };
  if (fetched?.requestId !== requestId) return { kind: "loading" };
  if (!fetched.content) return { kind: "failed", retry };
  return { kind: "ready", content: fetched.content };
}
