/**
 * モーダル共通シェルのテスト
 *
 * @description
 * - シートは、つまみ・見出しから十分に引き下げる、または払うと閉じる
 * - 引き下げが足りない・本文から始めた・広い画面・シートでないときは閉じない
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { SHEET_TRANSITION_MS } from "../_hooks/use-sheet-drag";
import { ModalShell, SheetDragRow } from "./modal-shell";

type PointerEventName = "pointerDown" | "pointerMove" | "pointerUp";

/** 時刻つきのポインターイベントを送る（払いの速さは時刻から決まる） */
function point(
  target: Element,
  name: PointerEventName,
  y: number,
  time: number,
  pointerType = "touch",
) {
  const event = createEvent[name](target, { bubbles: true });
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    pointerType: { value: pointerType },
    clientY: { value: y },
    timeStamp: { value: time },
  });
  fireEvent(target, event);
}

/** 指を 0 から distance まで、duration かけて引き下げて離す */
function drag(
  target: Element,
  distance: number,
  duration: number,
  pointerType?: string,
) {
  point(target, "pointerDown", 0, 1000, pointerType);
  point(target, "pointerMove", distance, 1000 + duration, pointerType);
  point(target, "pointerUp", distance, 1000 + duration, pointerType);
  act(() => vi.advanceTimersByTime(SHEET_TRANSITION_MS));
}

function renderShell(sheet: boolean) {
  const onClose = vi.fn();
  render(
    <ModalShell isOpen onClose={onClose} label="modal" sheet={sheet}>
      <SheetDragRow className="">
        <h3>title</h3>
        <button type="button">x</button>
      </SheetDragRow>
      <p>body</p>
    </ModalShell>,
  );
  return onClose;
}

function stubViewport(isCompact: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: isCompact }));
}

beforeEach(() => {
  vi.useFakeTimers();
  stubViewport(true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ModalShell のシート", () => {
  it("見出しから十分に引き下げると閉じる", () => {
    const onClose = renderShell(true);
    drag(screen.getByText("title"), 150, 1000);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("短い距離でも、速く払うと閉じる", () => {
    const onClose = renderShell(true);
    drag(screen.getByText("title"), 50, 50);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("引き下げが足りないと元の位置へ戻る", () => {
    const onClose = renderShell(true);
    const title = screen.getByText("title");
    const panel = screen.getByRole("dialog").firstElementChild as HTMLElement;
    point(title, "pointerDown", 0, 1000);
    point(title, "pointerMove", 50, 2000);
    expect(panel.getAttribute("style")).toContain("50px");
    point(title, "pointerUp", 50, 2000);
    act(() => vi.advanceTimersByTime(SHEET_TRANSITION_MS));
    expect(panel.getAttribute("style") ?? "").not.toContain("50px");
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["本文", () => screen.getByText("body")],
    ["× ボタン", () => screen.getByRole("button", { name: "x" })],
  ])("%sから引き下げても閉じない", (_name, target) => {
    const onClose = renderShell(true);
    drag(target(), 150, 1000);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("マウスでは閉じない", () => {
    const onClose = renderShell(true);
    drag(screen.getByText("title"), 150, 1000, "mouse");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("スマホ幅より広い画面では閉じない", () => {
    stubViewport(false);
    const onClose = renderShell(true);
    drag(screen.getByText("title"), 150, 1000);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("シートにしないモーダルは引き下げても閉じない", () => {
    const onClose = renderShell(false);
    drag(screen.getByText("title"), 150, 1000);
    expect(onClose).not.toHaveBeenCalled();
  });
});
