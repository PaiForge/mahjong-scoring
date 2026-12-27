// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { authorizeAs } from "@/test/mobile-auth-mock";
import {
  handleRecordYakuAnswer,
  handleReadYakuAnswers,
  handleClearYakuAnswers,
} from "./yaku-answers";
import { postJsonRequest } from "@/test/request";
const store = vi.hoisted(() => ({
  recordYakuAnswer: vi.fn(),
  getYakuAnswerSummary: vi.fn(),
  clearYakuAnswers: vi.fn(),
  YAKU_ANSWER_BODY_MAX_BYTES: 2048,
}));
vi.mock("./auth", async () => await import("@/test/mobile-auth-mock"));
vi.mock("../yaku-answers/store", () => store);
const record = { correct: ["Pinfu"], missed: [], wrong: [] };
function request() {
  return postJsonRequest(
    "https://example.test/api/mobile/v1/yaku-answers",
    record,
    { "X-App-Platform": "android" },
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  authorizeAs({ userId: "alice", username: "alice" });
});
it("プロフィールを作る前は記録しない", async () => {
  authorizeAs({ userId: "alice" });
  expect((await handleRecordYakuAnswer(request())).status).toBe(409);
  expect(store.recordYakuAnswer).not.toHaveBeenCalled();
});
it("記録・集計・消去は認証した本人に限る", async () => {
  store.recordYakuAnswer.mockResolvedValue({ ok: true });
  store.getYakuAnswerSummary.mockResolvedValue({ answers: 0, yaku: [] });
  expect((await handleRecordYakuAnswer(request())).status).toBe(204);
  expect(store.recordYakuAnswer).toHaveBeenCalledWith(
    "alice",
    record,
    "android",
  );
  expect((await handleReadYakuAnswers(new Request(request().url))).status).toBe(
    200,
  );
  expect(store.getYakuAnswerSummary).toHaveBeenCalledWith("alice");
  expect((await handleClearYakuAnswers(request())).status).toBe(204);
  expect(store.clearYakuAnswers).toHaveBeenCalledWith("alice");
});
