import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { useContext, type ReactNode } from "react";
import { useTranslations } from "use-intl";

import { YakuCheatsheet } from "../../../reference/yaku-cheatsheet";
import { ReferenceModal } from "./reference-modal";

/**
 * 役一覧参照シート（web の `YakuCheatsheetModal`）
 * 役一覧モーダル
 *
 * 答え合わせから出題ループを離脱せずに「その役がどんな形か」を確かめる
 * ための導線。点数表のシートと対になる。成立していた役には一覧内で印を
 * 付け、役を押して開いたときはその役まで送る。
 */
export function YakuCheatsheetModal({
  isOpen,
  onClose,
  markedYakuNames,
  focusedYakuName,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** この和了で成立している役（一覧内で印を付ける） */
  readonly markedYakuNames: readonly string[];
  /** 開いた直後に開いてスクロールする役（役を押して開いたとき） */
  readonly focusedYakuName?: string;
}) {
  const t = useTranslations("reference.yaku");
  const practice = useContext(YakuPracticeContext);
  const reference = (entry?: ReactNode) => (
    <YakuCheatsheet
      practiceEntry={entry}
      markedYakuNames={markedYakuNames}
      focusedYakuName={focusedYakuName}
    />
  );
  return (
    <ReferenceModal isOpen={isOpen} onClose={onClose} title={t("title")}>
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
