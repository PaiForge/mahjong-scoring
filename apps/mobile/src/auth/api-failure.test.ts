import { describe, expect, it } from "vitest";

import { jsonResponse } from "../test/api-client-mock";
import { apiFailureOf } from "./api-failure";

describe("apiFailureOf", () => {
  it("共通の理由が付いていればその理由", async () => {
    expect(await apiFailureOf(jsonResponse(403, { error: "banned" }))).toBe(
      "banned",
    );
    expect(
      await apiFailureOf(jsonResponse(503, { error: "authUnavailable" })),
    ).toBe("authUnavailable");
  });

  it("理由の読めない 5xx は、503 を除いて serverError", async () => {
    expect(await apiFailureOf(new Response("", { status: 500 }))).toBe(
      "serverError",
    );
    expect(
      await apiFailureOf(jsonResponse(502, { error: "somethingElse" })),
    ).toBe("serverError");
    expect(await apiFailureOf(new Response("", { status: 503 }))).toBe(
      "unknown",
    );
  });

  it("理由の読めない 4xx は unknown", async () => {
    expect(await apiFailureOf(new Response("", { status: 404 }))).toBe(
      "unknown",
    );
    expect(await apiFailureOf(jsonResponse(403, { error: "forbidden" }))).toBe(
      "unknown",
    );
  });
});
