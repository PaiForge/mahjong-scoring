import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authorizeAs,
  mockAuthorizeMobileRequest,
} from "@/test/mobile-auth-mock";

import { MOBILE_USERNAME_ERROR_CODES } from "@mahjong-scoring/features/account/mobile-api";
import { APP_PLATFORM_HEADER } from "@mahjong-scoring/features/app-version/mobile-api";

import { CURRENT_TERMS_VERSION } from "../legal/terms";

const { mockRegister } = vi.hoisted(() => ({
  mockRegister: vi.fn(),
}));

vi.mock("./auth", async () => await import("@/test/mobile-auth-mock"));
vi.mock("../users/register-username", () => ({
  registerUsernameForUser: mockRegister,
}));

import { handleRegisterUsername } from "./username";

function post(body: string, headers?: HeadersInit): Request {
  return new Request("https://example.test", { method: "POST", body, headers });
}

function postJson(body: unknown, headers?: HeadersInit): Request {
  return post(JSON.stringify(body), headers);
}

/** 同意の表示を持たない版のアプリの要求に付く、規約の扱い */
const DEEMED_WITHOUT_HEADER = {
  shownVersion: undefined,
  platform: null,
  withoutAcceptance: "deem",
} as const;

beforeEach(() => {
  vi.clearAllMocks();
  authorizeAs({ userId: "user-1" });
  mockRegister.mockResolvedValue({ success: true });
});

describe("handleRegisterUsername", () => {
  it("トークンの本人の名義でユーザー名を登録する", async () => {
    const response = await handleRegisterUsername(
      postJson({ username: "alice" }),
    );

    expect(mockRegister).toHaveBeenCalledWith(
      "user-1",
      "alice",
      undefined,
      DEEMED_WITHOUT_HEADER,
    );
    expect(await response.json()).toEqual({ success: true });
  });

  it("表示名を送られても受け取らない（ユーザー名を流用させる）", async () => {
    const response = await handleRegisterUsername(
      postJson({ username: "alice", displayName: "アリス" }),
    );

    expect(mockRegister).toHaveBeenCalledWith(
      "user-1",
      "alice",
      undefined,
      DEEMED_WITHOUT_HEADER,
    );
    expect(await response.json()).toEqual({ success: true });
  });

  describe("利用規約への同意", () => {
    it("termsVersion の無い要求（同意の表示を持たない版のアプリ）も断らず、deem で登録する", async () => {
      const response = await handleRegisterUsername(
        postJson({ username: "alice" }, { [APP_PLATFORM_HEADER]: "ios" }),
      );

      expect(response.status).toBe(200);
      expect(mockRegister).toHaveBeenCalledWith("user-1", "alice", undefined, {
        shownVersion: undefined,
        platform: "ios",
        withoutAcceptance: "deem",
      });
    });

    it("表示した現行版を本体へ渡す（本体が explicit を記録する）", async () => {
      const response = await handleRegisterUsername(
        postJson(
          { username: "alice", termsVersion: CURRENT_TERMS_VERSION },
          { [APP_PLATFORM_HEADER]: "android" },
        ),
      );

      expect(response.status).toBe(200);
      expect(mockRegister).toHaveBeenCalledWith("user-1", "alice", undefined, {
        shownVersion: CURRENT_TERMS_VERSION,
        platform: "android",
        withoutAcceptance: "deem",
      });
    });

    it("現行版と違う版も断らずに渡し、deem で登録する", async () => {
      const response = await handleRegisterUsername(
        postJson({ username: "alice", termsVersion: "2000-01-01" }),
      );

      expect(response.status).toBe(200);
      expect(mockRegister).toHaveBeenCalledWith("user-1", "alice", undefined, {
        shownVersion: "2000-01-01",
        platform: null,
        withoutAcceptance: "deem",
      });
    });

    it("知らない OS の申告は ios に倒さず null で記録させる", async () => {
      await handleRegisterUsername(
        postJson({ username: "alice" }, { [APP_PLATFORM_HEADER]: "web" }),
      );

      expect(mockRegister).toHaveBeenCalledWith(
        "user-1",
        "alice",
        undefined,
        DEEMED_WITHOUT_HEADER,
      );
    });

    it("文字列でない termsVersion は要求の形に合わず 400", async () => {
      const response = await handleRegisterUsername(
        postJson({ username: "alice", termsVersion: 20261212 }),
      );

      expect(response.status).toBe(400);
      expect(mockRegister).not.toHaveBeenCalled();
    });

    it.each(["terms_not_accepted", "terms_version_mismatch"])(
      "アプリの契約に無い理由 %s は 422 で返さず、想定外の失敗にする",
      async (error) => {
        mockRegister.mockResolvedValue({ error });

        await expect(
          handleRegisterUsername(postJson({ username: "alice" })),
        ).rejects.toThrow(error);
      },
    );
  });

  it("要求の形が通る本文は、最悪の長さでも本文の上限で弾かない", async () => {
    // 制御文字は JSON で \uXXXX（6 バイト）になり、1 文字あたりが最も長い
    const longest = "\u0001".repeat(200);

    const response = await handleRegisterUsername(
      postJson({ username: longest, termsVersion: longest }),
    );

    expect(mockRegister).toHaveBeenCalledWith("user-1", longest, undefined, {
      ...DEEMED_WITHOUT_HEADER,
      shownVersion: longest,
    });
    expect(response.status).toBe(200);
  });

  it("JSON でない本文は 400", async () => {
    const response = await handleRegisterUsername(post("{"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("要求の形に合わない本文は 400", async () => {
    const response = await handleRegisterUsername(
      postJson({ username: "a".repeat(201) }),
    );

    expect(response.status).toBe(400);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("上限を超える本文は、形が合っていても 400", async () => {
    // 未知のキーは要求の形では捨てられるので、本文の上限だけが弾く
    const response = await handleRegisterUsername(
      postJson({ username: "alice", padding: "x".repeat(5000) }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("認証を通った後に退会が受け付けられていれば 403 deleted", async () => {
    mockRegister.mockResolvedValue({ error: "unauthorized" });

    const response = await handleRegisterUsername(
      postJson({ username: "alice" }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "deleted" });
  });

  it.each(MOBILE_USERNAME_ERROR_CODES)(
    "登録で弾かれた理由 %s は 422 でそのまま返す",
    async (error) => {
      mockRegister.mockResolvedValue({ error });

      const response = await handleRegisterUsername(
        postJson({ username: "alice" }),
      );

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ error });
    },
  );

  it("認証に失敗すれば本文を読まずにその応答を返す", async () => {
    const denied = new Response(null, { status: 401 });
    mockAuthorizeMobileRequest.mockResolvedValue({
      ok: false,
      response: denied,
    });

    const response = await handleRegisterUsername(
      postJson({ username: "alice" }),
    );

    expect(response).toBe(denied);
    expect(mockRegister).not.toHaveBeenCalled();
  });
});
