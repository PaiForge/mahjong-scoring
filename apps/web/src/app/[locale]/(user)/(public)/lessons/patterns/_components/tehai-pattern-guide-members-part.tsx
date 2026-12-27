"use client";

import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { SectionTitleSkeleton } from "@/app/[locale]/(user)/_components/section-title-skeleton";
import { SignUpPanel } from "@/app/[locale]/(user)/_components/sign-up-panel";
import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";
import type { TehaiPatternGuideKey } from "@mahjong-scoring/features/tehai-patterns/guides";

import { useTehaiPatternGuideMembersPart } from "../_hooks/use-tehai-pattern-guide-members-part";

interface TehaiPatternGuideMembersPartProps {
  readonly patternKey: TehaiPatternGuideKey;
  /** 文言（解説の辞書はサーバーでしか読まないので、翻訳済みで受ける） */
  readonly labels: {
    readonly title: string;
    readonly description: string;
    readonly cta: string;
    readonly signIn: string;
    readonly loadFailed: string;
    readonly retry: string;
  };
  readonly signUpTarget: NavTarget;
  /** ログインの張る先（ログイン後にこのページへ戻す） */
  readonly signInTarget: NavTarget;
}

/**
 * 解説ページの、会員だけが読める後半
 * 手牌パターン解説の会員限定部分
 *
 * 未ログインの人には登録の案内を出し、会員には本文を後から取って描く
 * （`renderTehaiPatternGuideMembersPart`）。
 */
export function TehaiPatternGuideMembersPart({
  patternKey,
  labels,
  signUpTarget,
  signInTarget,
}: TehaiPatternGuideMembersPartProps) {
  const state = useTehaiPatternGuideMembersPart(patternKey, "page");

  switch (state.kind) {
    case "loading":
      return (
        <div className="space-y-4" aria-hidden="true">
          <SectionTitleSkeleton />
          <SkeletonBar className="h-48 w-full" radius="xl" />
        </div>
      );
    case "guest":
      return (
        <SignUpPanel
          title={labels.title}
          description={labels.description}
          cta={labels.cta}
          navTarget={signUpTarget}
          secondary={{ label: labels.signIn, navTarget: signInTarget }}
        />
      );
    case "failed":
      return (
        <div className="space-y-4 text-center" role="alert">
          <p className="text-sm text-surface-700">{labels.loadFailed}</p>
          <Button variant="secondary" onClick={state.retry}>
            {labels.retry}
          </Button>
        </div>
      );
    case "ready":
      return state.content;
  }
}

/**
 * 答え合わせのモーダルに添える、会員だけが読める要点
 * 手牌パターン解説の会員限定の要点
 *
 * 会員でなければ何も出さない。盤面の途中なので登録は勧めず、案内は
 * 「解説ページを見る」の先のページに任せる。
 */
export function TehaiPatternGuideMembersDigest({
  patternKey,
}: {
  readonly patternKey: TehaiPatternGuideKey;
}) {
  const state = useTehaiPatternGuideMembersPart(patternKey, "digest");
  if (state.kind === "loading") {
    return <SkeletonBar className="h-48 w-full" radius="xl" />;
  }
  return state.kind === "ready" ? state.content : undefined;
}
