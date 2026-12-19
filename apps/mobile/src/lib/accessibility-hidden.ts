/**
 * 読み上げ（VoiceOver / TalkBack）から子孫ごと隠す指定を、両 OS 分まとめて返す。
 *
 * iOS は `accessibilityElementsHidden`、Android は `importantForAccessibility` で隠す。
 * 片方だけ指定すると、もう片方の OS の読み上げには残ってしまうので、必ず対で入れる。
 * そのため直書きはせず、`<View {...hiddenFromAccessibility()} />` のように展開して使う
 * （直書きは lint の `local/no-one-sided-accessibility-prop` が止める）。
 *
 * `accessible={false}` だけでは足りない理由は `components/icons/symbol-icon.tsx` の TSDoc を参照。
 *
 * 定数ではなく関数なのは、`disabled` のときだけ隠すような条件付きの箇所が手書きに戻らないため。
 * 部品（コンポーネント）にしないのは、view の木が増えて見た目・レイアウトに響くため。
 * react-native を import しないのは、Node のテストから読めるようにするため。
 *
 * @param hidden 隠すか。省略時は隠す。
 */
export function hiddenFromAccessibility(hidden = true): {
  readonly accessibilityElementsHidden: boolean;
  readonly importantForAccessibility: "no-hide-descendants" | "auto";
} {
  return {
    accessibilityElementsHidden: hidden,
    importantForAccessibility: hidden ? "no-hide-descendants" : "auto",
  };
}
