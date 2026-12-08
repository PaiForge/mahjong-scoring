/**
 * マイページの末尾に出す版の表記の中身（ビルド番号があれば括弧で添える）
 * アプリバージョン表記
 *
 * @param version - アプリの版（`app.json` の `version`）。読めなければ undefined
 * @param buildNumber - iOS のビルド番号。読めなければ undefined
 * @returns 「1.2.0 (45)」の形。版が読めなければ undefined（行を出さない）
 */
export function formatAppVersion(
  version: string | undefined,
  buildNumber: string | undefined,
): string | undefined {
  if (version === undefined) return undefined;
  return buildNumber === undefined ? version : `${version} (${buildNumber})`;
}
