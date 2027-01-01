import { HaiKind } from "@mahjong-scoring/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ACTOR_ID,
  ADMIN_CLIENT_IP,
  mockRevalidatePath,
  setupAdminActor,
  setupNotAdmin,
} from "@/test/admin-action-mocks";

/**
 * 作成した問題の Server Action のテスト
 *
 * @description
 * DB の読み書き（`_lib/store.ts`。実 DB の統合テストが持つ）は差し替え、入口の順序だけを
 * 固定する: 管理者の確認 → 入力の形 → 盤面の検証 → 保存 → 再検証。クライアントの検証を
 * 信頼せず、盤面として受け付けない下書きを保存に渡さないことが要点。
 */

const { mockCreate, mockUpdateNote, mockDelete } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockUpdateNote: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock(
  "@/app/admin/_lib/auth",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock("../../_lib/store", () => ({
  createCuratedProblem: mockCreate,
  updateCuratedProblemNote: mockUpdateNote,
  deleteCuratedProblem: mockDelete,
}));

import { createCuratedProblem } from "../create-curated-problem";
import { deleteCuratedProblem } from "../delete-curated-problem";
import { updateCuratedProblemNote } from "../update-curated-problem-note";

const ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ACTOR = { actorId: ADMIN_ACTOR_ID, ipAddress: ADMIN_CLIENT_IP };

/** 門前の清一色の和了形の下書き */
const DRAFT = {
  kind: "agari-score",
  tableFormat: "yonma",
  hand: "1234566667789m",
  agariHai: "5m",
  isTsumo: true,
  jikaze: HaiKind.Nan,
  bakaze: HaiKind.Ton,
  doraMarkers: "4z",
  isRiichi: false,
  uraDoraMarkers: "",
  nukiPeiCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  setupAdminActor(undefined);
  mockCreate.mockResolvedValue({ id: ID, created: true });
  mockUpdateNote.mockResolvedValue(true);
  mockDelete.mockResolvedValue(true);
});

describe("createCuratedProblem", () => {
  it("管理者でなければ unauthorized で保存しない", async () => {
    setupNotAdmin();

    expect(await createCuratedProblem({ draft: DRAFT, note: "" })).toEqual({
      error: "unauthorized",
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("検証済みの盤面と、前後の空白を除いたメモを保存して一覧を再検証する", async () => {
    expect(
      await createCuratedProblem({ draft: DRAFT, note: "  出典のメモ\n" }),
    ).toEqual({ success: true, id: ID, created: true });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [request, note, actor] = mockCreate.mock.calls[0];
    expect(request).toMatchObject({
      kind: "agari-score",
      schemaVersion: 1,
      payload: { agariHai: 4, isTsumo: true, doraMarkers: [HaiKind.Pei] },
    });
    // 和了牌を足した 14 枚
    expect(request.payload.hand.closed).toHaveLength(14);
    expect(note).toBe("出典のメモ");
    expect(actor).toEqual(ACTOR);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/curated-problems");
  });

  it("既に一覧にある盤面は、成功のまま created: false で知らせる", async () => {
    mockCreate.mockResolvedValue({ id: ID, created: false });

    expect(await createCuratedProblem({ draft: DRAFT, note: "" })).toEqual({
      success: true,
      id: ID,
      created: false,
    });
  });

  it.each([
    ["オブジェクトでない", "1234566667789m"],
    ["下書きが無い", { note: "" }],
    ["メモが無い", { draft: DRAFT }],
    ["種別が未知", { draft: { ...DRAFT, kind: "other" }, note: "" }],
    ["風が数値でない", { draft: { ...DRAFT, jikaze: "2z" }, note: "" }],
    [
      "手牌が長すぎる",
      { draft: { ...DRAFT, hand: "1m".repeat(51) }, note: "" },
    ],
    ["メモが長すぎる", { draft: DRAFT, note: "あ".repeat(2001) }],
  ])("%s入力は errorInvalidInput で保存しない", async (_name, input) => {
    expect(await createCuratedProblem(input)).toEqual({
      error: "errorInvalidInput",
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["読めない手牌", { hand: "123x" }],
    ["赤 5", { agariHai: "0m" }],
    ["枚数が足りない手牌", { hand: "123456666778m" }],
    ["表ドラ表示牌が無い", { doraMarkers: "" }],
  ])("%sの下書きは errorInvalidProblem で保存しない", async (_name, fields) => {
    expect(
      await createCuratedProblem({ draft: { ...DRAFT, ...fields }, note: "" }),
    ).toEqual({ error: "errorInvalidProblem" });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("保存が落ちたら errorSaveFailed を返し、再検証しない", async () => {
    mockCreate.mockRejectedValue(new Error("boom"));

    expect(await createCuratedProblem({ draft: DRAFT, note: "" })).toEqual({
      error: "errorSaveFailed",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});

describe("updateCuratedProblemNote", () => {
  it("管理者でなければ unauthorized で書き換えない", async () => {
    setupNotAdmin();

    expect(await updateCuratedProblemNote(ID, "メモ")).toEqual({
      error: "unauthorized",
    });
    expect(mockUpdateNote).not.toHaveBeenCalled();
  });

  it("前後の空白を除いたメモで書き換えて一覧を再検証する", async () => {
    expect(await updateCuratedProblemNote(ID, " 直したメモ ")).toEqual({
      success: true,
    });
    expect(mockUpdateNote).toHaveBeenCalledWith(ID, "直したメモ", ACTOR);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/curated-problems");
  });

  it("空のメモにも書き換えられる", async () => {
    expect(await updateCuratedProblemNote(ID, "")).toEqual({ success: true });
    expect(mockUpdateNote).toHaveBeenCalledWith(ID, "", ACTOR);
  });

  it("uuid の形でない id は errorNotFound で DB に渡さない", async () => {
    expect(await updateCuratedProblemNote("1 OR 1=1", "メモ")).toEqual({
      error: "errorNotFound",
    });
    expect(mockUpdateNote).not.toHaveBeenCalled();
  });

  it.each([
    ["文字列でない", 42],
    ["長すぎる", "あ".repeat(2001)],
  ])("%sメモは errorInvalidInput で書き換えない", async (_name, note) => {
    expect(await updateCuratedProblemNote(ID, note)).toEqual({
      error: "errorInvalidInput",
    });
    expect(mockUpdateNote).not.toHaveBeenCalled();
  });

  it("行が無ければ errorNotFound で再検証しない", async () => {
    mockUpdateNote.mockResolvedValue(false);

    expect(await updateCuratedProblemNote(ID, "メモ")).toEqual({
      error: "errorNotFound",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("書き換えが落ちたら errorSaveFailed を返す", async () => {
    mockUpdateNote.mockRejectedValue(new Error("boom"));

    expect(await updateCuratedProblemNote(ID, "メモ")).toEqual({
      error: "errorSaveFailed",
    });
  });
});

describe("deleteCuratedProblem", () => {
  it("管理者でなければ unauthorized で消さない", async () => {
    setupNotAdmin();

    expect(await deleteCuratedProblem(ID)).toEqual({ error: "unauthorized" });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("一覧から外して一覧を再検証する", async () => {
    expect(await deleteCuratedProblem(ID)).toEqual({ success: true });
    expect(mockDelete).toHaveBeenCalledWith(ID, ACTOR);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/curated-problems");
  });

  it("uuid の形でない id は errorNotFound で DB に渡さない", async () => {
    expect(await deleteCuratedProblem(undefined)).toEqual({
      error: "errorNotFound",
    });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("行が無ければ errorNotFound で再検証しない", async () => {
    mockDelete.mockResolvedValue(false);

    expect(await deleteCuratedProblem(ID)).toEqual({ error: "errorNotFound" });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("削除が落ちたら errorDeleteFailed を返す", async () => {
    mockDelete.mockRejectedValue(new Error("boom"));

    expect(await deleteCuratedProblem(ID)).toEqual({
      error: "errorDeleteFailed",
    });
  });
});
