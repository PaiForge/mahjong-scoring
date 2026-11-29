/**
 * 要求本文を JSON として読む。上限を超えた・JSON でなければ undefined
 * 要求本文読み取り
 *
 * 本文はクライアントが自由に決められるので、読む前に大きさを絞る。
 * `Content-Length` は嘘をつけるため、ストリームを実バイト数で数え、上限を
 * 超えた時点でキャンセルする。本文全体の受信・文字列化を待たない。
 *
 * web の Route Handler（cookie 認証）とアプリ向け API（Bearer 認証）の両方が使う。
 * 応答の形（400 の本文・CORS）は入口ごとに違うので、ここは読むだけで応答を作らない。
 * アプリ向け API でスキーマの検証まで済ませるなら `parseMobileBody`。
 *
 * @param maxBytes - 受け付ける本文の上限（UTF-8 のバイト数）
 */
export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return undefined;
  if (!request.body || request.bodyUsed || request.body.locked)
    return undefined;
  const reader = request.body.getReader();
  try {
    const decoder = new TextDecoder();
    let bytes = 0;
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        // 送信元の cancel が終わるのも待たない。失敗しても不正要求として扱う。
        void reader.cancel().catch(() => {});
        return undefined;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const body: unknown = JSON.parse(text);
    return body;
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}
