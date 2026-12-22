"use client";

import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { useContext, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { YakuCheatsheet } from "@/app/[locale]/(user)/(public)/reference/yaku/_components/yaku-cheatsheet";
import { ReferenceModal } from "@/app/[locale]/(user)/_components/reference-modal";

interface YakuCheatsheetModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** この和了で成立している役（一覧内で目印を付ける） */
  readonly markedYakuNames: readonly string[];
  /** 開いた直後に展開してスクロールする役（役をタップして開いたとき） */
  readonly focusedYakuName?: string;
}

/**
 * 役一覧参照モーダル
 * 役一覧モーダル
 *
 * 答え合わせから出題ループを離脱せずに「その役がどんな形か」を確かめる
 * ための導線。点数表モーダルと対になる。成立していた役には一覧内で目印を
 * 付け、役をタップして開いたときはその役まで送る。
 */
export function YakuCheatsheetModal({
  isOpen,
  onClose,
  markedYakuNames,
  focusedYakuName,
}: YakuCheatsheetModalProps) {
  const tYaku = useTranslations("reference.yaku");

  const practice = useContext(YakuPracticeContext);
  const reference = (entry?: ReactNode) => (
    <YakuCheatsheet
      practiceEntry={entry}
      markedYakuNames={markedYakuNames}
      focusedYakuName={focusedYakuName}
    />
  );
  return (
    <ReferenceModal isOpen={isOpen} onClose={onClose} title={tYaku("title")}>
      {isOpen &&
        (practice && focusedYakuName ? (
          <practice.Sheet
            key={focusedYakuName}
            topic={{ kind: "yaku", name: focusedYakuName }}
            close={onClose}
          >
            {reference}
          </practice.Sheet>
        ) : (
          reference()
        ))}
    </ReferenceModal>
  );
}
