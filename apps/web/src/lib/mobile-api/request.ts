import type { NextResponse } from "next/server";
import type { z } from "zod";

import { readJsonBody } from "../request-body";

import { mobileInvalidRequest } from "./response";

/** {@link parseMobileBody} の結果。失敗時はそのまま返せる 400 の応答を持つ */
export type MobileBodyResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly response: NextResponse };

/**
 * アプリ向け API の要求本文を読み、スキーマで検証する。通らなければ 400 `invalidRequest`
 * アプリAPI本文検証
 *
 * 上限超過・JSON でない・空の本文は {@link readJsonBody} が undefined にするので、
 * 本文を省略できる API はスキーマの側で undefined を受ける（`z.preprocess` 等）。
 *
 * @param maxBytes - 受け付ける本文の上限（UTF-8 のバイト数）
 */
export async function parseMobileBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes: number,
): Promise<MobileBodyResult<T>> {
  const body = schema.safeParse(await readJsonBody(request, maxBytes));
  if (body.success) return { ok: true, data: body.data };
  return {
    ok: false,
    response: mobileInvalidRequest(),
  };
}
