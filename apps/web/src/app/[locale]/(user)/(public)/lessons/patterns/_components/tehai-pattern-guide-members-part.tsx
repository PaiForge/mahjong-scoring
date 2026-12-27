"use client";

import type { ReactNode } from "react";

import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { SignUpPanel } from "@/app/[locale]/(user)/_components/sign-up-panel";
import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";
import type { TehaiPatternGuideKey } from "@mahjong-scoring/features/tehai-patterns/guides";

import { useTehaiPatternGuideMembersPart } from "../_hooks/use-tehai-pattern-guide-members-part";

interface TehaiPatternGuideMembersPartProps {
  readonly patternKey: TehaiPatternGuideKey;
  /** スモークの下に敷く、本文を埋め草にした後半 */
  readonly preview: ReactNode;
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
 * 未ログインの人には、続きの分量と形が分かるようにスモークで覆った後半を見せ、
 * その上に登録の案内を重ねる。会員には本文を後から取って描く
 * （`renderTehaiPatternGuideMembersPart`）。ログインの確定前と取得中はスモークだけを
 * 見せ、案内の有無や本文への差し替えで下の要素が動かないようにする。
 *
 * 後半は画面より長くなるので、案内は後半を読み進める間、画面に留める（sticky）。
 */
export function TehaiPatternGuideMembersPart({
  patternKey,
  preview,
  labels,
  signUpTarget,
  signInTarget,
}: TehaiPatternGuideMembersPartProps) {
  const state = useTehaiPatternGuideMembersPart(patternKey, "page");

  switch (state.kind) {
    case "loading":
      return <Smoked>{preview}</Smoked>;
    case "guest":
      return (
        <div className="relative">
          <Smoked>{preview}</Smoked>
          <div className="absolute inset-0 z-10 px-2 py-16">
            <div className="sticky top-24 mx-auto max-w-md">
              <SignUpPanel
                title={labels.title}
                description={labels.description}
                cta={labels.cta}
                navTarget={signUpTarget}
                secondary={{ label: labels.signIn, navTarget: signInTarget }}
              />
            </div>
          </div>
        </div>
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

/** 中身をぼかして減光し、操作と読み上げから外す */
function Smoked({ children }: { readonly children: ReactNode }) {
  return (
    <div inert className="opacity-60 blur-[3px] select-none">
      {children}
    </div>
  );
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
