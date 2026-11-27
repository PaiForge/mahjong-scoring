/**
 * アプリ内課金の課金環境の定数（App Store・Google Play）
 *
 * `purchases.apple_environment` / `google_environment` の CHECK と、テストの購入を
 * 数えない比較（追加購入の禁止・未失効の購入の取得）の両方がこの値を引く。
 * DB のスキーマ（`lib/db/schema.ts`）は drizzle-kit が Node で直接読むため、
 * `server-only` を import するファイル（各 `verifier.ts`）の定数を読めない。
 * そこで定数だけをこのファイルに切り出し、`server-only` を import しない
 * （`PurchaseKind` と同じ扱い）。各 `verifier.ts` はここから再 export する。
 */

/**
 * App Store の課金環境
 * 課金環境
 *
 * - `Sandbox` — TestFlight・審査・開発中の課金。実際には課金されず、本番の
 *   サーバーにも届く
 * - `Production` — App Store で配布したアプリの実際の課金
 *
 * Apple にはほかに `Xcode` / `LocalTesting`（StoreKit の設定ファイルによる
 * 端末内の試験。Apple の署名が無い）があるが、検証を通らないので扱わない。
 */
export const AppleEnvironment = {
  Sandbox: "Sandbox",
  Production: "Production",
} as const;
export type AppleEnvironment =
  (typeof AppleEnvironment)[keyof typeof AppleEnvironment];

/**
 * Google Play の購入の課金環境
 * 課金環境（Google Play）
 *
 * - `Test` — ライセンステスターの購入（課金されない）と、開発用のモック購入
 * - `Production` — 実際に課金された購入
 *
 * `purchases.google_environment` にこの値をそのまま入れる。
 */
export const GoogleEnvironment = {
  Test: "Test",
  Production: "Production",
} as const;
export type GoogleEnvironment =
  (typeof GoogleEnvironment)[keyof typeof GoogleEnvironment];
