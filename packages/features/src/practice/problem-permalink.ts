/**
 * 問題 1 問の公開 URL（`/problems/<公開 ID>`）のパスと ID の形
 * 問題公開URL
 *
 * 公開 ID は保存した問題の行（`practice_problems.public_id`）が持つ値で、同一性の
 * ハッシュ（SHA-256 の小文字の 16 進）の先頭 {@link PROBLEM_PUBLIC_ID_LENGTH} 桁。
 * DB の生成列の桁数もこの定数から作るので、変えるとマイグレーションが出て、
 * 配った URL が切れる。
 *
 * 和了形と聴牌形で URL の形を分けない。種別は行が持ち、同じ盤面の URL を 1 つに
 * 保つため。
 *
 * このモジュールは純粋（React に触れない）。
 */

/** 問題ページのパスの親 */
export const PROBLEMS_PATH = "/problems";

/** 公開 ID の桁数（content_hash の先頭から取る 16 進の桁数） */
export const PROBLEM_PUBLIC_ID_LENGTH = 16;

/** 公開 ID の形（小文字の 16 進だけ。桁数は {@link PROBLEM_PUBLIC_ID_LENGTH}） */
const PUBLIC_ID_PATTERN = new RegExp(`^[0-9a-f]{${PROBLEM_PUBLIC_ID_LENGTH}}$`);

/**
 * 公開 ID の形（小文字の 16 進 16 桁）か
 * 問題公開ID判定
 *
 * 大文字は小文字に直さず偽にする。直すと 1 つの問題に複数の URL ができる。
 */
export function isProblemPublicId(value: string): boolean {
  return PUBLIC_ID_PATTERN.test(value);
}

/**
 * 問題 1 問のロケール非依存のパス（`/problems/<id>`）
 * 問題パス
 *
 * @param publicId - 公開 ID（{@link isProblemPublicId} を通る値）
 */
export function problemHref(publicId: string): string {
  return `${PROBLEMS_PATH}/${publicId}`;
}
