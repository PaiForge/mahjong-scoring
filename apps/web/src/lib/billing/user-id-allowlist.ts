/**
 * カンマ区切りの user_id の一覧を集合にする
 * user_id許可リスト解析
 *
 * 課金されないテストの購入（App Store の Sandbox・Google Play のライセンス
 * テスター）に特典を付けてよい利用者の許可リストを、環境変数の値から読む。
 * 前後の空白を落として小文字に揃え、空の要素は捨てる。未設定・空なら空集合。
 * ストアごとに読み方が違うと、片方だけ許可の判定がずれる。
 *
 * @param value - 環境変数の値（未設定なら undefined）
 */
export function parseUserIdAllowlist(
  value: string | undefined,
): ReadonlySet<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((id) => id.trim().toLowerCase())
      .filter((id) => id.length > 0),
  );
}
