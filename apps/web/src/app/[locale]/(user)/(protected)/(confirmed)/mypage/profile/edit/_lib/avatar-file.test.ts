/**
 * アバターの API のエラーを画面の文言のキーに直す対応のテスト
 *
 * @description
 * 対応に無いエラーは汎用の失敗の文言に落ちる。理由を伝えたいエラーが
 * 汎用の「失敗しました」に埋もれないことを固定する。
 */
import { describe, expect, it } from "vitest";

import { avatarUploadErrorKey } from "./avatar-file";

describe("avatarUploadErrorKey", () => {
  it("利用規約への同意が無くて断られたら、その理由の文言を出す", () => {
    expect(avatarUploadErrorKey("termsAcceptanceRequired")).toBe(
      "termsAcceptanceRequired",
    );
  });

  it("知らないエラーは汎用のアップロード失敗の文言に落とす", () => {
    expect(avatarUploadErrorKey("uploadFailed")).toBe("avatarUploadFailed");
  });
});
