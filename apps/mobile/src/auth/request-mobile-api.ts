import {
  apiFailureOf,
  callMobileApi,
  errorOf,
  type ApiFailure,
  type MobileApiInit,
} from "./api-client";
import { readJson } from "./read-json";

/** アプリ向け API の結果（成功の値か、失敗の理由） */
export type MobileApiResult<T, F> =
  { readonly value: T } | { readonly error: F };

/**
 * アプリ向け API の結果（成功なら値をそのまま、失敗なら理由）
 * アプリAPI結果（値そのまま）
 *
 * {@link readMobileApi} が返す形。読み取りの API（お知らせ・ランキング・
 * マイページ）はこれを失敗の集合だけ変えた別名で持つ。
 */
export type MobileApiValue<T, F> = T | { readonly error: F };

/**
 * 要求を送り、成功なら応答を検証して返す
 * アプリAPI要求
 *
 * 送れなかった・名義が変わっていた（{@link callMobileApi} の失敗）はその理由、
 * 成功の本文が契約の形でなければ `unknown`、失敗の応答は `failureOf` で丸める。
 *
 * @param path - API のパス
 * @param init - 要求の指定。端末に預けた記録を送るので、名義（`asUser`）を必ず渡す
 * @param parse - 成功の本文を契約の形に検証する。形が違えば undefined
 * @param failureOf - 失敗の応答を理由に丸める
 */
export async function requestMobileApi<T, F>(
  path: string,
  init: MobileApiInit & { readonly asUser: string },
  parse: (body: unknown) => T | undefined,
  failureOf: (response: Response) => Promise<F>,
): Promise<MobileApiResult<T, ApiFailure | F>> {
  const response = await callMobileApi(path, init);
  if (typeof response === "string") return { error: response };
  if (response.ok) {
    const value = parse(await readJson(response));
    return value === undefined ? { error: "unknown" } : { value };
  }
  return { error: await failureOf(response) };
}

/**
 * 要求を送り、成功なら応答の値をそのまま、失敗なら `{ error }` を返す
 * アプリAPI要求（値をそのまま）
 *
 * {@link requestMobileApi} と同じ規則で、読み取りの API（マイページ・通知・
 * ランキング）が返す `T | { error }` の形に開く。成功の値を `value` に包まない
 * ので、画面側は `"error" in result` だけで分けられる。
 *
 * @param path - API のパス
 * @param init - 要求の指定。名義（`asUser`）を必ず渡す
 * @param parse - 成功の本文を契約の形に検証する。形が違えば undefined
 * @param failureOf - 失敗の応答を理由に丸める
 */
export async function readMobileApi<T extends object, F>(
  path: string,
  init: MobileApiInit & { readonly asUser: string },
  parse: (body: unknown) => T | undefined,
  failureOf: (response: Response) => Promise<F>,
): Promise<MobileApiValue<T, ApiFailure | F>> {
  const result = await requestMobileApi(path, init, parse, failureOf);
  return "value" in result ? result.value : result;
}

/**
 * 本文を読まない書き込みを送り、成功したか、失敗の理由かを返す
 * アプリAPI書き込み
 *
 * 失敗の扱いは {@link requestMobileApi} と同じ。成功の応答は本文を確かめない
 * （既読化・全消去・設定の保存のように、返すものが無い API に使う）。
 *
 * @param path - API のパス
 * @param init - 本文と名義（`asUser`。必ず渡す）
 * @param failureOf - 失敗の応答を理由に丸める
 */
export async function postMobileApi<F>(
  path: string,
  init: Pick<MobileApiInit, "body"> & { readonly asUser: string },
  failureOf: (response: Response) => Promise<F>,
): Promise<{ readonly success: true } | { readonly error: ApiFailure | F }> {
  const response = await callMobileApi(path, { ...init, method: "POST" });
  if (typeof response === "string") return { error: response };
  if (!response.ok) return { error: await failureOf(response) };
  return { success: true };
}

/**
 * 失敗の応答を、API 固有の理由・共通の丸めの順に丸める
 * アプリAPI失敗の丸め
 *
 * 本文の `error` が API 固有の理由なら、その理由（503 の「Apple に届かない」
 * 等を含む）。それ以外は共通の丸め（{@link apiFailureOf}。503 を除く 5xx は
 * `serverError`）。
 *
 * @param response - 失敗の応答
 * @param isDomainError - API 固有の理由かを判定する型ガード
 */
export async function domainFailureOf<E>(
  response: Response,
  isDomainError: (value: unknown) => value is E,
): Promise<E | ApiFailure> {
  const error = await errorOf(response.clone());
  return isDomainError(error) ? error : apiFailureOf(response);
}
