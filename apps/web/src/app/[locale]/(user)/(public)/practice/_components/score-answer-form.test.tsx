import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));

import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { useDisplaySettingsStore } from "@/app/_hooks/use-display-settings-store";
import { ScoreAnswerForm } from "./score-answer-form";

function firstRealOptionValue(select: HTMLElement): string {
  const opts = within(select)
    .getAllByRole("option")
    .filter((o) => (o as HTMLOptionElement).value !== "");
  return (opts[0] as HTMLOptionElement).value;
}

// このファイルは select の入力方式を検査する（タイルは score-tile-picker.test.tsx）
beforeEach(() => {
  useDisplaySettingsStore.setState({ scoreInput: "select" });
});

afterEach(() => {
  useDisplaySettingsStore.setState({ koTsumoInput: "combined" });
});

describe("ScoreAnswerForm 切り上げ満貫", () => {
  /**
   * 端末の設定と、問題のルールで渡す値を決めて描いたときの選択肢。切り上げ満貫で
   * 変わるのは子ツモの組（2000/3900 の有無）だけなので、子ツモで見る
   */
  function optionValues(
    device: boolean,
    ruled: boolean | undefined,
  ): readonly string[] {
    useRuleSettingsStore.setState({ kiriageMangan: device });
    const { unmount } = render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo
        han={3}
        onSubmit={vi.fn()}
        translationNamespace="x"
        kiriageMangan={ruled}
      />,
    );
    const values = within(screen.getByRole("combobox"))
      .getAllByRole("option")
      .map((option) => (option as HTMLOptionElement).value);
    unmount();
    return values;
  }

  afterEach(() => {
    useRuleSettingsStore.setState({ kiriageMangan: false });
  });

  it("渡されなければ端末の設定に従う（四麻）", () => {
    expect(optionValues(true, undefined)).not.toEqual(
      optionValues(false, undefined),
    );
  });

  it("問題のルールで渡された値を、端末の設定より優先する（三麻）", () => {
    expect(optionValues(true, false)).toEqual(optionValues(false, undefined));
    expect(optionValues(false, true)).toEqual(optionValues(true, undefined));
  });
});

describe("ScoreAnswerForm autoSubmit", () => {
  it("単一選択（子ロン）は選択した時点で送信し、ボタンを表示しない", () => {
    const onSubmit = vi.fn();
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={false}
        han={3}
        onSubmit={onSubmit}
        translationNamespace="x"
        autoSubmit
      />,
    );

    // 自動送信時は「回答する」ボタンを出さない
    expect(screen.queryByRole("button", { name: "answer" })).toBeNull();

    const select = screen.getByRole("combobox");
    const value = firstRealOptionValue(select);
    fireEvent.change(select, { target: { value } });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      type: "ron",
      score: Number(value),
    });
  });

  it("子ツモは組の select 1 つで、選んだ時点で1回だけ送信する", () => {
    const onSubmit = vi.fn();
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={true}
        han={3}
        onSubmit={onSubmit}
        translationNamespace="x"
        autoSubmit
      />,
    );

    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "300/500" } });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      type: "koTsumo",
      fromKo: 300,
      fromOya: 500,
    });
  });

  it("子ツモの分割入力は2つとも選び終えた時点で1回だけ送信する", () => {
    useDisplaySettingsStore.setState({ koTsumoInput: "split" });
    const onSubmit = vi.fn();
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={true}
        han={3}
        onSubmit={onSubmit}
        translationNamespace="x"
        autoSubmit
      />,
    );

    const [koSelect, oyaSelect] = screen.getAllByRole("combobox");
    const koValue = firstRealOptionValue(koSelect!);
    const oyaValue = firstRealOptionValue(oyaSelect!);

    // 片方だけではまだ送信しない
    fireEvent.change(koSelect!, { target: { value: koValue } });
    expect(onSubmit).not.toHaveBeenCalled();

    // 両方揃った時点で送信
    fireEvent.change(oyaSelect!, { target: { value: oyaValue } });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      type: "koTsumo",
      fromKo: Number(koValue),
      fromOya: Number(oyaValue),
    });
  });

  it("autoSubmit 無効時は選択しても送信せず、ボタンから送信する", () => {
    const onSubmit = vi.fn();
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={false}
        han={3}
        onSubmit={onSubmit}
        translationNamespace="x"
      />,
    );

    const select = screen.getByRole("combobox");
    fireEvent.change(select, {
      target: { value: firstRealOptionValue(select) },
    });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "answer" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("ScoreAnswerForm のラベル", () => {
  function renderForm(isTsumo: boolean) {
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={isTsumo}
        han={3}
        onSubmit={() => {}}
        translationNamespace="x"
      />,
    );
  }

  it("点数の select をラベルから引ける", () => {
    renderForm(false);

    expect(screen.getByLabelText("selectScore")).toBeDefined();
  });

  it("子ツモの組の select を「子から / 親から」の順を示すラベルから引ける", () => {
    renderForm(true);

    const select = screen.getByLabelText("koTsumoScore");
    expect(
      within(select)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toContain("300/500");
  });

  it("子ツモの分割入力の2つの select をそれぞれのラベルから引ける", () => {
    useDisplaySettingsStore.setState({ koTsumoInput: "split" });
    renderForm(true);

    expect(screen.getByLabelText("fromKo")).toBeDefined();
    expect(screen.getByLabelText("fromOya")).toBeDefined();
  });
});

describe("ScoreAnswerForm の正誤フィードバック", () => {
  function renderForm(props: {
    isTsumo?: boolean;
    showFeedback?: boolean;
    lastAnswerCorrect?: boolean;
  }) {
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={props.isTsumo ?? false}
        han={3}
        onSubmit={() => {}}
        translationNamespace="x"
        disabled={props.showFeedback}
        showFeedback={props.showFeedback}
        lastAnswerCorrect={props.lastAnswerCorrect}
      />,
    );
  }

  it("未回答では正誤の色を付けない", () => {
    renderForm({});

    const select = screen.getByRole("combobox");
    expect(select.className).toContain("border-surface-400");
    expect(select.className).not.toContain("border-success");
    expect(select.className).not.toContain("border-destructive");
  });

  it("正解の直後は緑に染まり、disabled のグレーを被せない", () => {
    renderForm({ showFeedback: true, lastAnswerCorrect: true });

    const select = screen.getByRole("combobox");
    expect(select.className).toContain("border-success");
    expect(select.className).toContain("bg-success-subtle");
    // 回答を送ると select は disabled になるため、グレーを残すと正誤の地を塗り潰す
    expect(select.className).not.toContain("disabled:bg-surface-100");
  });

  it("不正解の直後は赤に染まる", () => {
    renderForm({ showFeedback: true, lastAnswerCorrect: false });

    const select = screen.getByRole("combobox");
    expect(select.className).toContain("border-destructive");
    expect(select.className).toContain("bg-destructive-subtle");
  });

  it("無回答の正解開示中（lastAnswerCorrect が undefined）は色を付けない", () => {
    renderForm({ showFeedback: true });

    const select = screen.getByRole("combobox");
    expect(select.className).toContain("border-surface-400");
  });

  it("子ツモの分割入力は2つの select をまとめて同じ色にする", () => {
    useDisplaySettingsStore.setState({ koTsumoInput: "split" });
    renderForm({ isTsumo: true, showFeedback: true, lastAnswerCorrect: false });

    for (const select of screen.getAllByRole("combobox")) {
      expect(select.className).toContain("border-destructive");
    }
  });
});

describe("ScoreAnswerForm の入力方式の切り替え", () => {
  it("タイルで描いた欄の切り替えボタンを押すと select に変わる", () => {
    useDisplaySettingsStore.setState({ scoreInput: "tiles" });
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={false}
        han={3}
        onSubmit={() => {}}
        translationNamespace="x"
      />,
    );
    expect(screen.queryByRole("combobox")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "switchToSelect" }));

    expect(screen.getByRole("combobox")).toBeDefined();
    expect(screen.getByRole("button", { name: "switchToTiles" })).toBeDefined();
  });

  it("子ツモの分割入力では「親から」のラベル行にだけボタンを置く", () => {
    useDisplaySettingsStore.setState({ koTsumoInput: "split" });
    render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={true}
        han={3}
        onSubmit={() => {}}
        translationNamespace="x"
      />,
    );

    expect(
      screen.getAllByRole("button", { name: "switchToTiles" }),
    ).toHaveLength(1);
  });
});

describe("ScoreAnswerForm fixedRules", () => {
  function renderOptions(props: {
    readonly fixedRules?: boolean;
    readonly allowDoubleYakuman?: boolean;
  }): readonly string[] {
    const { unmount } = render(
      <ScoreAnswerForm
        isOya={false}
        isTsumo={false}
        han={3}
        onSubmit={vi.fn()}
        translationNamespace="x"
        {...props}
      />,
    );
    const values = within(screen.getByRole("combobox"))
      .getAllByRole("option")
      .map((o) => (o as HTMLOptionElement).value)
      .filter((v) => v !== "");
    unmount();
    return values;
  }

  it("端末の切り上げ満貫・ダブル役満の設定で選択肢が変わらない", () => {
    useRuleSettingsStore.setState({ kiriageMangan: false });
    const standard = renderOptions({ fixedRules: true });

    // 設定を変えても（3翻の選択肢が満貫まで広がる・64000 が増える）固定される
    useRuleSettingsStore.setState({ kiriageMangan: true });
    const fixed = renderOptions({ fixedRules: true, allowDoubleYakuman: true });
    expect(fixed).toEqual(standard);

    // 固定しなければ設定が効く（対照）
    const device = renderOptions({ allowDoubleYakuman: true });
    expect(device).not.toEqual(standard);

    useRuleSettingsStore.setState({ kiriageMangan: false });
  });
});
