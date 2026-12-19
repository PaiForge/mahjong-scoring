import { type ReactNode, type Ref, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from "react-native";

import { useLiveRegion } from "../hooks/use-live-region";
import { borderWidth, radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { TextLink } from "./text-link";

interface TextFieldProps {
  readonly label: string;
  /** ラベルの右に並べる操作（ユーザー名の自動生成など。web の `labelAction`） */
  readonly labelAction?: ReactNode;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly placeholder?: string;
  /** 欄の下に添える補足（入力の規則・この欄の誤り・入力の候補） */
  readonly hint?: string;
  /** `hint` の下に置く操作（候補を入れるボタン等）。`hint` があるときだけ出る */
  readonly hintAction?: {
    readonly title: string;
    readonly onPress: () => void;
    readonly testID?: string;
  };
  /** この欄の誤り。枠と `hint` を誤りの色にする（文言は `hint` で渡す） */
  readonly error?: boolean;
  /** パスワードとして伏せる */
  readonly secure?: boolean;
  readonly maxLength?: number;
  /** 複数行の欄（自己紹介など）。改行を入力でき、数行ぶんの高さを取る */
  readonly multiline?: boolean;
  /** 何を入れる欄かを OS に伝える（自動入力・キーボードの種類） */
  readonly kind?:
    | "email"
    | "password"
    | "newPassword"
    | "username"
    | "handle"
    | "oneTimeCode"
    | "text";
  readonly editable?: boolean;
  /** 画面を開いたら入力を始められるようにする */
  readonly autoFocus?: boolean;
  /**
   * キーボードの Return の役目。`next` は次の欄へ移るとき — `onSubmitEditing` で
   * 次の欄にフォーカスを移し、キーボードを閉じずに済ませる
   */
  readonly returnKeyType?: "next" | "done";
  readonly onSubmitEditing?: () => void;
  readonly onBlur?: () => void;
  /** フォーカスを移す（Return で次の欄へ送る）ための入力欄の参照 */
  readonly ref?: Ref<TextInputInstance>;
  /** UI テスト（Maestro）が欄を引く印。文字（ラベル・プレースホルダ）は辞書で変わるので使わない */
  readonly testID?: string;
}

/** 欄の種類ごとの OS への伝え方（パスワードの自動入力・メールのキーボード） */
const KIND_PROPS: Record<
  NonNullable<TextFieldProps["kind"]>,
  Partial<TextInputProps>
> = {
  email: {
    keyboardType: "email-address",
    autoComplete: "email",
    textContentType: "emailAddress",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  password: {
    autoComplete: "current-password",
    textContentType: "password",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  newPassword: {
    autoComplete: "new-password",
    textContentType: "newPassword",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  username: {
    autoComplete: "username-new",
    textContentType: "username",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  // 他のサービスのアカウント名（SNS）。自分のユーザー名として自動入力させない
  handle: {
    autoComplete: "off",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  // メールで届いた確認コード。iOS はキーボードの上にメールのコードを候補として出す
  oneTimeCode: {
    keyboardType: "number-pad",
    autoComplete: "one-time-code",
    textContentType: "oneTimeCode",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  text: {},
};

/**
 * ラベル付きの 1 行の入力欄（web の `AuthTextField`）
 * テキスト入力欄
 *
 * 細い枠（`panelFrameStyle` と同じ 1px）で組み、入力中だけ枠を主操作の色（`action`）にする。文字は 16pt — iOS の web 版で
 * それ未満だと、入力を始めたときに画面が拡大される。
 */
export function TextField({
  label,
  labelAction,
  value,
  onChangeText,
  placeholder,
  hint,
  hintAction,
  error = false,
  secure = false,
  maxLength,
  multiline = false,
  kind = "text",
  editable = true,
  autoFocus,
  returnKeyType,
  onSubmitEditing,
  onBlur,
  ref,
  testID,
}: TextFieldProps) {
  const styles = useStyles();
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  // 誤りの文だけを出た時点で読ませる。誤りでない補足（入力の決まり等）は、props も
  // 展開せず Android でも読ませない
  const liveRegion = useLiveRegion(error ? hint : undefined);
  return (
    <View style={styles.field}>
      {labelAction === undefined ? (
        <Text style={styles.label}>{label}</Text>
      ) : (
        <View style={styles.labelRow}>
          <Text style={styles.label}>{label}</Text>
          {labelAction}
        </View>
      )}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.surface400}
        secureTextEntry={secure}
        maxLength={maxLength}
        multiline={multiline}
        editable={editable}
        autoFocus={autoFocus}
        returnKeyType={returnKeyType}
        submitBehavior={returnKeyType === "next" ? "submit" : undefined}
        onSubmitEditing={onSubmitEditing}
        testID={testID}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        accessibilityLabel={label}
        style={[
          styles.input,
          multiline && styles.multiline,
          error && styles.inputError,
          focused && styles.inputFocused,
        ]}
        {...KIND_PROPS[kind]}
      />
      {hint !== undefined && (
        <Text
          {...(error ? liveRegion : undefined)}
          style={[styles.hint, error && styles.hintError]}
        >
          {hint}
        </Text>
      )}
      {hint !== undefined && hintAction !== undefined && (
        <View style={styles.hintAction}>
          <TextLink onPress={hintAction.onPress} testID={hintAction.testID}>
            {hintAction.title}
          </TextLink>
        </View>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    field: {
      gap: 6,
    },
    labelRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    label: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.surface700,
    },
    input: {
      borderWidth: borderWidth.panel,
      borderColor: colors.surface400,
      borderRadius: radius.sm,
      backgroundColor: colors.card,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 16,
      color: colors.surface700,
    },
    // 4 行ぶん。iOS の複数行の TextInput は上下の余白を独自に持つので、
    // paddingTop で 1 行の欄と文字の位置をそろえる
    multiline: {
      minHeight: 112,
      paddingTop: 11,
      textAlignVertical: "top",
    },
    inputError: {
      borderColor: colors.destructive,
    },
    inputFocused: {
      borderColor: colors.action,
    },
    hint: {
      fontSize: 13,
      color: colors.mutedForeground,
    },
    hintError: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.destructiveStrong,
    },
    // TextLink の左の余白ぶん戻し、文字の頭を欄と補足にそろえる
    hintAction: {
      alignItems: "flex-start",
      marginLeft: -8,
    },
  }),
);
