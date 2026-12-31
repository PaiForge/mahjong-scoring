"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";

import type { ArchiveKind } from "@mahjong-scoring/core";
import {
  SHARE_SERVICES,
  shareServiceUrl,
} from "@mahjong-scoring/features/practice/problem-share/share";
import { ModalShell, SheetDragRow } from "@/app/_components/modal-shell";
import { FOCUS_RING_CLASSES } from "@/app/_components/_lib/link-classes";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { EllipsisHorizontalIcon } from "@/app/[locale]/(user)/_components/icons/ellipsis-horizontal-icon";
import { ShareServiceIcon } from "@/app/[locale]/(user)/_components/icons/share-service-icon";
import { ModalCloseButton } from "@/app/[locale]/(user)/_components/modal-close-button";

/** 「コピーしました」を出しておく時間 */
const COPIED_LABEL_MS = 2000;

/** 共有先 1 つ（丸いアイコンと、その下の名前）の並べ方 */
const TARGET_CLASSES = `flex w-16 flex-col items-center gap-1.5 rounded-lg text-xs text-surface-700 transition-opacity hover:opacity-80 ${FOCUS_RING_CLASSES}`;

interface ProblemShareDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** 共有する絶対 URL。用意できるまでは undefined */
  readonly url: string | undefined;
  /** 問題の種別（X の投稿欄に入れておく文を選ぶ） */
  readonly kind: ArchiveKind;
}

/**
 * 問題を共有するシート（SNS の並び + リンクのコピー）
 * 問題共有シート
 *
 * 動画・音楽のサービスの web 版が出す共有の画面と同じ組み方: 上に丸いロゴの
 * 共有先（X・LINE・Facebook・その他）、下にリンクの欄とコピーのボタン。スマホ幅では
 * 下端のシートになる。
 *
 * @design ブラウザの共有（`navigator.share`）を直接開かず、「その他」に置く
 * デスクトップの主なブラウザには無いか、出る中身が OS で大きく違い、X・LINE が並ばない
 * ことが多い。`navigator.share` とクリップボードへの書き込みは「押した直後」しか
 * 許されず、URL の発行の返事を待ってから呼ぶと Safari が拒む。先に画面を開いて
 * URL を用意し、用意できてから押させれば、どちらも押した直後に呼べる。
 */
export function ProblemShareDialog({
  isOpen,
  onClose,
  url,
  kind,
}: ProblemShareDialogProps) {
  const t = useTranslations("problemShare");
  const tCommon = useTranslations("common");
  const titleId = useId();

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} labelledBy={titleId} sheet>
      <SheetDragRow className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-xl font-bold text-surface-900">
          {t("title")}
        </h3>
        <ModalCloseButton onClick={onClose} label={tCommon("close")} />
      </SheetDragRow>
      <ShareTargets url={url} kind={kind} />
      <ShareLinkField url={url} />
    </ModalShell>
  );
}

/** ブラウザの共有を開く。利用者が閉じたとき（拒否）は何もしない */
async function openNativeShare(url: string): Promise<void> {
  try {
    await navigator.share({ url });
  } catch {
    // 閉じただけでも拒否になる。開けなくても、下のリンクのコピーで共有できる
  }
}

function ShareTargets({
  url,
  kind,
}: Pick<ProblemShareDialogProps, "url" | "kind">) {
  const t = useTranslations("problemShare");
  const text = t(
    kind === "agari-score" ? "text.agariScore" : "text.tenpaiScore",
  );
  // シートはクライアントで押してから描くので、ここで直接見てよい
  const canShareNatively = typeof navigator.share === "function";

  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-3">
      {SHARE_SERVICES.map((service) => {
        // services.x / services.line / services.facebook
        const name = t(`services.${service}`);
        return (
          <li key={service}>
            {url === undefined ? (
              <PendingTarget name={name}>
                <ShareServiceIcon service={service} />
              </PendingTarget>
            ) : (
              <a
                href={shareServiceUrl(service, { url, text })}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("openService", { service: name })}
                className={TARGET_CLASSES}
              >
                <ShareServiceIcon service={service} />
                {name}
              </a>
            )}
          </li>
        );
      })}
      {canShareNatively && (
        <li>
          {url === undefined ? (
            <PendingTarget name={t("services.more")}>
              <MoreIcon />
            </PendingTarget>
          ) : (
            <button
              type="button"
              onClick={() => void openNativeShare(url)}
              aria-label={t("more")}
              className={TARGET_CLASSES}
            >
              <MoreIcon />
              {t("services.more")}
            </button>
          )}
        </li>
      )}
    </ul>
  );
}

/** URL を用意している間の共有先。場所と形は変えず、薄くして押せないことを示す */
function PendingTarget({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      aria-disabled
      className="flex w-16 flex-col items-center gap-1.5 text-xs text-surface-700 opacity-40"
    >
      {children}
      {name}
    </span>
  );
}

function MoreIcon() {
  return (
    <span className="flex size-12 items-center justify-center rounded-full bg-surface-100 text-surface-700">
      <EllipsisHorizontalIcon className="size-6" />
    </span>
  );
}

/**
 * リンクの欄とコピーのボタン
 *
 * コピーできたことはボタンの文言で示す（押した指のすぐ先で変わる。トーストは
 * シートの下端に重なる）。コピーできない環境では欄を選択しておき、手でコピーできる
 * ようにする。
 */
function ShareLinkField({ url }: Pick<ProblemShareDialogProps, "url">) {
  const t = useTranslations("problemShare");
  const inputRef = useRef<HTMLInputElement>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_LABEL_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = async () => {
    if (url === undefined) return;
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
    } catch {
      inputRef.current?.select();
      toast.error(t("copyFailed"));
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-surface-300 bg-input py-1.5 pr-1.5 pl-3">
      <input
        ref={inputRef}
        type="text"
        readOnly
        value={url ?? ""}
        placeholder={t("preparing")}
        aria-label={t("link")}
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 flex-1 bg-transparent text-base text-surface-800 placeholder:text-surface-500 focus:outline-none sm:text-sm"
      />
      <Button
        size="sm"
        onClick={() => void copy()}
        disabled={url === undefined}
      >
        <span aria-live="polite">{t(isCopied ? "copied" : "copy")}</span>
      </Button>
    </div>
  );
}
