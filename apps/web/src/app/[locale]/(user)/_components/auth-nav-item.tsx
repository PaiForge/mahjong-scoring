"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DeferredPrefetchLink } from "./deferred-prefetch-link";
import { UserIcon } from "./icons/user-icon";
import { UserAvatar } from "./user-avatar";
import { useAuth } from "@/app/_contexts/auth-context";
import { isViewerProfilePending } from "@/app/_contexts/viewer-profile-pending";
import { SkeletonBar } from "@/app/_components/skeleton-bar";
import {
  FOCUS_RING_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/app/_components/_lib/link-classes";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";
import { localizedHref } from "@/i18n/public-path";
import { PREFERENCES_PATH } from "@mahjong-scoring/features/routes";
import { resolveNavTarget, type LocaleLinks } from "./_lib/locale-links";
import { JapaneseOnlyMark, LocaleNavLink } from "./locale-nav-link";

const MENU_ITEM_CLASSES =
  "block border-b border-surface-100 px-4 py-3 text-sm font-bold text-foreground transition-colors hover:bg-surface-100 focus-visible:bg-surface-100 focus-visible:outline-none";

/**
 * ヘッダー右側のアカウント表示。
 * blindfold-chess の AuthStatusDisplay を移植。
 * 認証済み: アバター丸ボタン → ドロップダウン（マイページ/設定/ログアウト）。
 * ドロップダウンは外側を押すか Escape で閉じる。
 * アバターを設定していればその画像を、未設定ならユーザーアイコンを出す。
 * 設定済みの画像には枠を付けない。未設定時のアイコンは中身が線画で、
 * 枠が無いと背景に溶けるので細線の円で囲む。
 * 未認証: ログイン（テキストリンク）/ 新規登録（枠線のみのボタン）。
 * 同形のボタンを 2 つ並べるとセグメントに見えるため、押せる面は新規登録だけに絞る。
 * その新規登録も緑の塗りにはしない。ヘッダーは遷移の場であって
 * 登録の本命導線は LP ヒーローや結果画面の CTA が持つため、ここはアバター
 * （細線の円）と同じ重さに揃え、認証状態が変わっても右端の重量を一定に保つ。
 *
 * 英語のページでは、英語版の無いログイン / 新規登録の導線を出さない。
 * ヘッダーの 1 行に「日本語のみ」と添える幅が無く、英語の名前のまま日本語の
 * 画面へ飛ばすと行き先の言語を偽るため（英語の点数表を読むのにログインは
 * 要らない。日本語へは言語切替で移れる）。メニューの中の項目は幅があるので、
 * 日本語のページへ素のリンクで向けて「日本語のみ」と添える。
 */
export function AuthNavItem({
  localeLinks,
}: {
  /** 今のページの言語と公開 href の表（ヘッダーがサーバーで作って渡す） */
  readonly localeLinks: LocaleLinks;
}) {
  const t = useTranslations("nav");
  const router = useRouter();
  const { user, isLoading, profile, isProfileLoading, signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const { locale } = localeLinks;

  const handleSignOut = useCallback(async () => {
    setIsOpen(false);
    await signOut();
    // 行き先は今の言語のトップ（`localizedHref("/", locale)`。日本語は `/`、英語は
    // `/en`）。素の `/` に送ると英語でログアウトした人が日本語の LP に着く。
    // 英語のトップも日本語と同じく、未ログインなら LP、ログイン済みなら proxy が
    // dashboard へ rewrite するので、どちらの言語でも同じ体験になる（登録完了・
    // 退会完了の行き先と同じ規則）。言語は `useLocale()` ではなく、ヘッダーが
    // 渡す `localeLinks.locale` を読む — メニューのリンクと同じ値で、型が
    // 対応言語に絞られている。`@/i18n/navigation` の `useRouter` は公開状態の表ごと
    // クライアントの JS に載るので使わない。
    // トーストの預かりは接頭辞の無いパスで渡す（`toastOnArrival` が着地側と
    // 揃えて接頭辞を外して比べる）。トップに着いてから出す（ここで出すと表示時間が
    // 遷移の裏で減る）。
    const next = "/";
    toastOnArrival(next, t("signOutSuccess"), "success");
    router.push(localizedHref(next, locale));
  }, [signOut, t, router, locale]);

  useEffect(() => {
    if (!isOpen) return;
    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // 閉じたメニューは inert になり、中のフォーカスは行き場を失う。先にボタンへ戻す
      if (containerRef.current?.contains(document.activeElement)) {
        buttonRef.current?.focus();
      }
      setIsOpen(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // ログイン済みならプロフィール（アバター）が届くまでスケルトンを続ける。
  // 先にユーザーアイコンを出すと、アバター設定済みの人には毎回アイコン →
  // アバターの差し替わりが見えてしまう。
  // スケルトンは灰色の円だけで示す（ProblemListSkeleton と同じ理由）。
  // 実物の枠は border-box なので直径は変わらない。
  if (isViewerProfilePending({ user, isLoading, isProfileLoading })) {
    return <SkeletonBar radius="full" className="h-8 w-8" />;
  }

  if (!user) {
    const signIn = resolveNavTarget("/sign-in", localeLinks);
    const signUp = resolveNavTarget("/sign-up", localeLinks);
    if (signIn.crossLocale || signUp.crossLocale) return undefined;
    return (
      <div className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
        <DeferredPrefetchLink
          href={signIn.href}
          className={`font-medium whitespace-nowrap ${TEXT_LINK_CLASSES}`}
        >
          {t("login")}
        </DeferredPrefetchLink>
        <DeferredPrefetchLink
          href={signUp.href}
          className={`rounded-lg border border-panel bg-card px-2.5 py-1 font-bold whitespace-nowrap text-action transition-colors hover:border-action/50 hover:bg-brand-subtle sm:px-3 sm:py-1.5 ${FOCUS_RING_CLASSES}`}
        >
          {t("signUp")}
        </DeferredPrefetchLink>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className={`flex items-center justify-center rounded-full transition-opacity hover:opacity-80 ${FOCUS_RING_CLASSES}`}
        aria-label={t("account")}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        {profile?.avatarUrl ? (
          <UserAvatar
            avatarUrl={profile.avatarUrl}
            name={profile.name}
            size="sm"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-primary-300 bg-brand-subtle text-foreground dark:border-action/50">
            <UserIcon className="size-5" />
          </span>
        )}
      </button>

      {/* メニューは閉じていても mount したままにする（invisible + inert）。
          閉じている間に unmount すると中の Link がプリフェッチされず、開いてすぐ
          クリックしたときにサーバ応答までスケルトンも出ない（無反応に見える）。
          visibility: hidden なら IntersectionObserver が発火するので、Link は
          ページの読み込みが落ち着いた時点（DeferredPrefetchLink）で遷移先
          （/mypage は loading 境界まで）を取得しておける。
          router.prefetch() で先読みする案は Next 16 の Segment Cache で Link 自身の
          プリフェッチと干渉し、開いて待ってから押しても遅くなったため採らない。 */}
      <div
        role="menu"
        inert={!isOpen}
        aria-hidden={!isOpen}
        className={`absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-panel bg-card shadow-lg ${isOpen ? "" : "invisible"}`}
      >
        {[
          { path: "/mypage", label: t("mypage") },
          { path: PREFERENCES_PATH, label: t("settings") },
        ].map(({ path, label }) => {
          const target = resolveNavTarget(path, localeLinks);
          return (
            <LocaleNavLink
              key={path}
              navTarget={target}
              linkKind="deferred"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className={MENU_ITEM_CLASSES}
            >
              {label}
              {target.crossLocale && (
                <JapaneseOnlyMark label={t("language.japaneseOnly")} />
              )}
            </LocaleNavLink>
          );
        })}
        <button
          type="button"
          role="menuitem"
          onClick={handleSignOut}
          className="block w-full px-4 py-3 text-left text-sm font-bold text-foreground transition-colors hover:bg-surface-100 focus-visible:bg-surface-100 focus-visible:outline-none"
        >
          {t("signOut")}
        </button>
      </div>
    </div>
  );
}
