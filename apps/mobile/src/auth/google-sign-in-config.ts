/**
 * Google の OAuth クライアント ID の末尾
 *
 * Google Cloud Console が振る ID は `<番号>-<文字列>.apps.googleusercontent.com` の形。
 */
const CLIENT_ID_SUFFIX = ".apps.googleusercontent.com";

/** Google のネイティブのログインに渡すクライアント ID */
export interface GoogleSignInConfig {
  /**
   * Web アプリケーションの種類のクライアント ID。Android は ID トークンをこの ID 宛て
   * （`aud`）に発行するので必須。iOS では使わない
   */
  readonly webClientId: string | undefined;
  /** iOS の種類のクライアント ID。iOS では必須で、Android では使わない */
  readonly iosClientId: string | undefined;
}

/**
 * この端末で Google のネイティブのログインに使うクライアント ID を決める
 * Googleログイン設定解決
 *
 * - iOS: iOS のクライアント ID が要る（URL スキームもここから作る。{@link toGoogleIosUrlScheme}）
 * - Android: Web のクライアント ID が要る（Android のクライアントは署名鍵の SHA-1 で端末側を
 *   照合するだけで、コードには出てこない）
 * - それ以外（画面確認用の web 版）: ネイティブのログインが無い
 *
 * 要る ID が無ければ undefined を返し、画面は Google のボタンを出さない（Supabase の接続先が
 * 無いビルドがログインを出さないのと同じ考え方。ストアのビルドに入れる値は EAS の環境変数だけで
 * 決め、既定値を持たない）。形の崩れた ID も無いものとして扱う — iOS は URL スキームが
 * Info.plist に無いまま Google の SDK を呼ぶと落ちるため、ボタンを出す条件と
 * `app.config.ts` が URL スキームを足す条件を同じ関数で揃える。
 */
export function resolveGoogleSignInConfig({
  platform,
  webClientId,
  iosClientId,
}: {
  readonly platform: string;
  readonly webClientId: string | undefined;
  readonly iosClientId: string | undefined;
}): GoogleSignInConfig | undefined {
  const web = normalizeClientId(webClientId);
  const ios = normalizeClientId(iosClientId);
  if (platform === "ios")
    return ios === undefined
      ? undefined
      : { webClientId: undefined, iosClientId: ios };
  if (platform === "android")
    return web === undefined
      ? undefined
      : { webClientId: web, iosClientId: undefined };
  return undefined;
}

/**
 * iOS のクライアント ID から、Info.plist に足す URL スキームを作る
 * GoogleのiOS URLスキーム
 *
 * Google の SDK はログインの結果をこのスキーム（クライアント ID を逆順にしたもの。
 * `com.googleusercontent.apps.<番号>-<文字列>`）でアプリへ返す。形の崩れた ID は undefined。
 */
export function toGoogleIosUrlScheme(
  iosClientId: string | undefined,
): string | undefined {
  const id = normalizeClientId(iosClientId);
  if (id === undefined) return undefined;
  return `com.googleusercontent.apps.${id.slice(0, -CLIENT_ID_SUFFIX.length)}`;
}

/** 前後の空白を落とし、Google のクライアント ID の形でなければ undefined にする */
function normalizeClientId(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed?.endsWith(CLIENT_ID_SUFFIX)) return undefined;
  if (trimmed.length === CLIENT_ID_SUFFIX.length) return undefined;
  return trimmed;
}
