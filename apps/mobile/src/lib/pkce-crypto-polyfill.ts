/**
 * PKCE が使う `crypto.getRandomValues` と `crypto.subtle.digest` の補い方
 *
 * Google のログインは PKCE で受け取る（`auth/google-sign-in.ts`）。supabase-js は
 * その検証用の値（code verifier）を `crypto.getRandomValues` で作り、SHA-256 の
 * ハッシュ（code challenge）を `crypto.subtle.digest` で作る。React Native の JS エンジン
 * （Hermes）にはどちらも無い。
 *
 * supabase-js は `crypto` そのものが無ければ `Math.random` と、ハッシュしない方式
 * （`plain`）に落とすが、このアプリは `crypto.randomUUID` だけを先に生やしている
 * （`random-uuid-polyfill.ts`）。`crypto` はあるのに `getRandomValues` が無い状態になり、
 * supabase-js は確かめずに呼んで例外になる — Google のボタンが回り続けて何も起きない。
 *
 * `Math.random` に落ちる形へ合わせる（`crypto` を消す）のではなく、両方を OS の実装
 * （expo-crypto）で補う。検証用の値は、戻りの `code` を横取りされてもセッションに
 * 交換できないようにするためのもので、推測できる乱数や、ブラウザの URL に載る値そのもの
 * （`plain`）では役目を果たさない。
 */

/** 補う対象（`globalThis` のうち PKCE が使う 2 つだけを見る） */
export interface PkceCryptoHost {
  crypto?: {
    getRandomValues?: unknown;
    subtle?: unknown;
  };
}

/** 補うのに使う OS の実装（アプリでは expo-crypto のもの） */
export interface PkceCryptoSource {
  /** 渡された配列を暗号用の乱数で埋めて返す */
  readonly getRandomValues: <T extends Uint8Array | Uint32Array>(array: T) => T;
  /** SHA-256 のハッシュを返す */
  readonly digestSha256: (data: BufferSource) => Promise<ArrayBuffer>;
}

/**
 * `crypto.getRandomValues` と `crypto.subtle.digest` が無ければ補う
 * PKCE用cryptoの差し込み
 *
 * 既にあるものは差し替えない（web 版はブラウザのものを使う）。`crypto` 自体が無ければ
 * この 2 つだけを持つオブジェクトを置く。
 *
 * 補う `subtle` が持つのは `digest` の SHA-256 だけ。他のアルゴリズムは拒む（呼ぶ側が
 * 「対応している」と誤解して違うハッシュを受け取らないため）。`subtle` の他のメソッド
 * （`importKey`・`verify` 等）は無いままで、supabase-js のうちそれらを使う機能
 * （`getClaims` の署名の検証）はこのアプリでは呼ばない。
 *
 * @param host - 補う先（アプリでは `globalThis`）
 * @param source - 補うのに使う実装
 */
export function installPkceCrypto(
  host: PkceCryptoHost,
  source: PkceCryptoSource,
): void {
  const target = (host.crypto ??= {});
  if (typeof target.getRandomValues !== "function")
    target.getRandomValues = source.getRandomValues;
  if (target.subtle === undefined)
    target.subtle = {
      digest: (
        algorithm: string | { readonly name: string },
        data: BufferSource,
      ): Promise<ArrayBuffer> => {
        const name = typeof algorithm === "string" ? algorithm : algorithm.name;
        if (name.toUpperCase() !== "SHA-256")
          return Promise.reject(
            new Error(`crypto.subtle.digest: unsupported algorithm ${name}`),
          );
        return source.digestSha256(data);
      },
    };
}
