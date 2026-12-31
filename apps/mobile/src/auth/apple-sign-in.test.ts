import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ callMobileApi: vi.fn() }));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("expo-apple-authentication", () => ({
  AppleAuthenticationScope: { EMAIL: 1 },
  isAvailableAsync: async () => true,
  signInAsync: async () => ({
    identityToken: "identity-token",
    authorizationCode: "authorization-code",
  }),
}));
vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: async () => "hashed-nonce",
  randomUUID: () => "raw-nonce",
}));
vi.mock("./supabase-client", () => ({
  supabase: {
    auth: {
      signInWithIdToken: async () => ({
        data: { user: { id: "user-1" } },
        error: undefined,
      }),
    },
  },
}));
vi.mock("./api-client", () => ({ callMobileApi: mocks.callMobileApi }));

const { signInWithApple } = await import("./apple-sign-in");

/** 最初の送信から数えた、各送信の時刻（ミリ秒） */
async function sentAt(): Promise<readonly number[]> {
  const start = Date.now();
  const times: number[] = [];
  const respond = mocks.callMobileApi.getMockImplementation();
  mocks.callMobileApi.mockImplementation(async (...args: unknown[]) => {
    times.push(Date.now() - start);
    return respond?.(...args);
  });
  expect(await signInWithApple()).toBe("signedIn");
  await vi.advanceTimersByTimeAsync(120_000);
  return times;
}

describe("Apple の認可コードの受け渡し", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    mocks.callMobileApi.mockReset();
  });

  it("届けば 1 回だけ、ログインした本人として認可コードを送る", async () => {
    mocks.callMobileApi.mockImplementation(async () => ({ status: 204 }));
    expect(await sentAt()).toEqual([0]);
    expect(mocks.callMobileApi).toHaveBeenCalledWith(expect.any(String), {
      method: "POST",
      body: { authorizationCode: "authorization-code" },
      asUser: "user-1",
    });
  });

  it.each(["network", "authUnavailable", "rateLimited"])(
    "%s が続く間は 2 秒・10 秒・30 秒空けて送り直し、4 回で諦める",
    async (failure) => {
      mocks.callMobileApi.mockImplementation(async () => failure);
      expect(await sentAt()).toEqual([0, 2_000, 12_000, 42_000]);
    },
  );

  it.each([429, 500, 503])("応答 %i も送り直す", async (status) => {
    mocks.callMobileApi.mockImplementation(async () => ({ status }));
    expect(await sentAt()).toEqual([0, 2_000, 12_000, 42_000]);
  });

  it("途中で届いたら、そこで止める", async () => {
    let calls = 0;
    mocks.callMobileApi.mockImplementation(async () => {
      calls += 1;
      return calls === 1 ? "network" : { status: 204 };
    });
    expect(await sentAt()).toEqual([0, 2_000]);
  });

  it.each(["unauthorized", "userChanged"])(
    "%s は送り直さない",
    async (failure) => {
      mocks.callMobileApi.mockImplementation(async () => failure);
      expect(await sentAt()).toEqual([0]);
    },
  );

  it("サーバーが断った応答（4xx）は送り直さない", async () => {
    mocks.callMobileApi.mockImplementation(async () => ({ status: 400 }));
    expect(await sentAt()).toEqual([0]);
  });
});
