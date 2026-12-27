/**
 * 詳細ページが扱う対象の名前（ユーザー名等）。状態チップと並べる。
 *
 * ページの見出しは上端の帯（`AdminTopbarTitle`）が持つので、見出し要素にしない。
 * ユーザー名の無い利用者をメールアドレスや UUID で名乗るため、区切りの無い長い語
 * でも折り返す（`wrap-anywhere`）。`min-w-0` は flex の中で語の長さより縮める
 * ようにするため。
 */
export function AdminRecordName({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <p className="min-w-0 text-lg font-semibold wrap-anywhere text-surface-900">
      {children}
    </p>
  );
}
