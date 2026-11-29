import { describe, expect, it } from "vitest";

import {
  resolveGoogleSignInConfig,
  toGoogleIosUrlScheme,
} from "./google-sign-in-config";

const WEB_ID = "123-web.apps.googleusercontent.com";
const IOS_ID = "123-ios.apps.googleusercontent.com";

describe("resolveGoogleSignInConfig", () => {
  it("iOS は iOS のクライアント ID だけを使う", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "ios",
        webClientId: WEB_ID,
        iosClientId: IOS_ID,
      }),
    ).toEqual({ webClientId: undefined, iosClientId: IOS_ID });
  });

  it("iOS は iOS のクライアント ID が無ければ出さない", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "ios",
        webClientId: WEB_ID,
        iosClientId: undefined,
      }),
    ).toBeUndefined();
  });

  it("Android は Web のクライアント ID だけを使う", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "android",
        webClientId: WEB_ID,
        iosClientId: IOS_ID,
      }),
    ).toEqual({ webClientId: WEB_ID, iosClientId: undefined });
  });

  it("Android は Web のクライアント ID が無ければ出さない", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "android",
        webClientId: undefined,
        iosClientId: IOS_ID,
      }),
    ).toBeUndefined();
  });

  it("画面確認用の web 版では出さない", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "web",
        webClientId: WEB_ID,
        iosClientId: IOS_ID,
      }),
    ).toBeUndefined();
  });

  it("形の崩れた ID は無いものとして扱う", () => {
    for (const id of ["", "  ", "abc", ".apps.googleusercontent.com"])
      expect(
        resolveGoogleSignInConfig({
          platform: "ios",
          webClientId: undefined,
          iosClientId: id,
        }),
      ).toBeUndefined();
  });

  it("前後の空白を落とす", () => {
    expect(
      resolveGoogleSignInConfig({
        platform: "android",
        webClientId: ` ${WEB_ID}\n`,
        iosClientId: undefined,
      }),
    ).toEqual({ webClientId: WEB_ID, iosClientId: undefined });
  });
});

describe("toGoogleIosUrlScheme", () => {
  it("iOS のクライアント ID を逆順にしたスキームを作る", () => {
    expect(toGoogleIosUrlScheme(IOS_ID)).toBe(
      "com.googleusercontent.apps.123-ios",
    );
  });

  it("ID が無いか形が崩れていれば作らない", () => {
    expect(toGoogleIosUrlScheme(undefined)).toBeUndefined();
    expect(toGoogleIosUrlScheme("abc")).toBeUndefined();
  });
});
