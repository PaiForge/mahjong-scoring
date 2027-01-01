// === Problem: Jantou Fu ===
export { generateJantouFuQuestion } from "./problem/jantou-fu/generator";
export type {
  JantouFuQuestion,
  JantouFuChoice,
} from "./problem/jantou-fu/types";

export { calculateJantouFu } from "./problem/shared/jantou-fu";

// === Problem: Machi Fu ===
export { generateMachiFuQuestion } from "./problem/machi-fu/generator";
export type { MachiFuQuestion } from "./problem/machi-fu/types";
export { calculateMachiFu } from "./score/machi-fu";

// === Problem: Mentsu Fu ===
export { generateMentsuFuQuestion } from "./problem/mentsu-fu/generator";
export type { MentsuFuQuestion } from "./problem/mentsu-fu/types";

// === Problem: Tehai Fu ===
export { generateMentsuJantouFuQuestion } from "./problem/mentsu-jantou-fu/generator";
export type {
  MentsuJantouFuQuestion,
  MentsuJantouFuItem,
} from "./problem/mentsu-jantou-fu/types";

// === Problem: Total Fu ===
export {
  calculateTotalFu,
  generateTotalFuQuestion,
  generateTotalFuQuestionInRange,
} from "./problem/total-fu/generator";
export type { TotalFuGeneratorOptions } from "./problem/total-fu/generator";
export { totalFuChoices } from "./problem/total-fu/range";
export type { TotalFuRange } from "./problem/total-fu/range";
export type { TotalFuQuestion } from "./problem/total-fu/types";
export {
  FU_MACHI_KEYS,
  formatFuReasonJa,
  JANTOU_FU_REASON_KEYS,
} from "./score/fu-calculator";
export type {
  FuDetail,
  FuMachiKey,
  FuReasonSpec,
  JantouFuReasonKey,
} from "./score/fu-calculator";

// === Problem: Yaku ===
export {
  generateYakuQuestion,
  generateYakuQuestionInRange,
} from "./problem/yaku/generator";
export { isYakuQuestionInRange, YAKU_RANGES } from "./problem/yaku/range";
export type { YakuRange } from "./problem/yaku/range";
export { judgeYakuAnswer } from "./problem/yaku/judgement";
export {
  SELECTABLE_YAKU,
  YAKU_DEFAULT_ORDER,
  normalizeYakuOrder,
} from "./problem/yaku/constants";
export type { YakuQuestion } from "./problem/yaku/types";

// === Problem: Yaku Han ===
export { generateYakuHanQuestion } from "./problem/yaku-han/generator";
export {
  YAKU_HAN_ENTRIES,
  YAKUMAN_HAN,
  YAKUHAI_ENTRY_NAME,
  groupYakuHanEntriesByMenzenHan,
  DEFAULT_YAKU_HAN_RANGE,
  getYakuHanEntries,
  isKuisagariEntry,
  canPromptNaki,
  normalizeYakuHanRange,
} from "./problem/yaku-han/constants";
export type { YakuHanRange } from "./problem/yaku-han/constants";
export type { YakuHanQuestion, YakuHanEntry } from "./problem/yaku-han/types";

// === Problem: Shared ===
export { retryGenerate } from "./problem/retry-generate";
export type { KazeContext, AgariContext } from "./problem/shared/agari-context";
export { defaultIdGenerator } from "./core/id";
export type { IdGenerator } from "./core/id";
export { defaultRandomSource, mulberry32 } from "./core/random";
export type { RandomSource } from "./core/random";

// === Problem: Score ===
export { generateValidScoreQuestion } from "./problem/score/generator";
export { buildScoreQuestion } from "./problem/score/build-question";
export type {
  ScoreQuestionBuildInput,
  ScoreQuestionBuildError,
  RiichiInput,
} from "./problem/score/build-question";
export { SCORE_FILTERABLE_YAKU } from "./problem/score/filterable-yaku";
export {
  DEFAULT_SCORE_JUDGEMENT_MODE,
  FIELD_JUDGEMENTS,
  judgeAnswer,
  judgeAnswerFields,
  judgeYakuName,
  judgeYakuSelection,
} from "./problem/score/judgement";
export type {
  AnswerFieldJudgements,
  FieldJudgement,
  ScoreJudgementMode,
} from "./problem/score/judgement";
export { extractScoreFacts } from "./problem/score/facts";
export type {
  ScoreAnswerFacts,
  ScoreFacets,
  ScoreFacts,
} from "./problem/score/facts";
export { SCORING_VERSION } from "./problem/score/scoring-version";
export {
  SCORE_YAKU_NAME_MAP,
  isAnswerYakuId,
  isScoreYakuId,
  scoreYakuIdOfName,
} from "./core/yaku-names";
export type { ScoreYakuId } from "./core/yaku-names";
export {
  clampHanToYakuman,
  isYakumanHan,
  isMangan,
  isFuRelevant,
  getScoreLevelName,
  scoreLevelNameKey,
  scoreTierForHan,
  hanRangeOf,
  DISPLAY_TIERS,
  MANGAN_MIN_HAN,
  MANGAN_PLUS_TIERS,
} from "./score/tiers";
export type { HanTier, HanRange } from "./score/tiers";
export {
  mentsuTehaiFu,
  FUTEI_FU,
  TSUMO_AGARI_FU,
  MENZEN_RON_AGARI_FU,
} from "./score/mentsu-tehai-fu";
export {
  resolveMentsuBreakdown,
  resolveMentsuBreakdowns,
} from "./score/mentsu-structure";
export type {
  MentsuBreakdown,
  MentsuBreakdownBlock,
  MentsuBreakdownRow,
  MentsuBreakdownCandidate,
  MentsuBreakdownContext,
  JantouBreakdownRow,
} from "./score/mentsu-structure";
export { SCORE_RANGES } from "./problem/score/types";
export type {
  ScoreQuestion,
  UserAnswer,
  JudgementResult,
  QuestionGeneratorOptions,
  ScoreRange,
  YakuDetail,
  YakuSelectionState,
  YakuSelectionJudgement,
} from "./problem/score/types";
export type { YakuJudgementSource } from "./problem/score/judgement";
export { sumYakuHan } from "./problem/score/yaku-han";
export {
  parseTehai,
  parseHais,
  parseKazehai,
  haiIdToMpsz,
  haisToMpsz,
} from "./problem/score/mpsz-serializer";

// === Score ===
export {
  CHIITOITSU_FU,
  PINFU_TSUMO_FU,
  PINFU_RON_FU,
  FU_VALUES,
  isFu,
  RON_SCORES_KO,
  RON_SCORES_OYA,
  TSUMO_SCORES_OYA_PART,
  TSUMO_SCORES_KO_PART,
} from "./score/constants";
export {
  koTsumoPaymentOptions,
  koTsumoPaymentKey,
  LOWEST_MANGAN_REACHABLE_HAN,
} from "./score/ko-tsumo-payments";
export type { KoTsumoPaymentOptions } from "./score/ko-tsumo-payments";

// === Core ===
export { YAKU_OPTIONS } from "./core/yaku-names";
export { getKazeName, isOya, kazeNameKey } from "./core/kaze";
export type { KazeNameKey } from "./core/kaze";
export {
  calculateBasePoints,
  ceilTo100,
  calculateKoScore,
  calculateOyaScore,
  calculateTierScore,
  calculateStandaloneMentsuFu,
  getTsumoTotal,
  isInvalidCell,
  HIGH_SCORES,
} from "./core/score-table-math";
export type {
  KoTsumoPayment,
  RoleScore,
  TsumoPayment,
} from "./core/score-table-math";

// === Problem: Score Table Practice ===
export { generateScoreTableQuestion } from "./problem/score-table/generator";
export { judgeScoreTableAnswer } from "./problem/score-table/judgement";
export type {
  ScoreTableQuestion,
  ScoreTableAnswer,
  ScoreTableUserAnswer,
  ScoreTableGeneratorOptions,
} from "./problem/score-table/types";

// === Core: 立場・和了方法 ===
export {
  isRole,
  isWinType,
  paymentKindOf,
  roleOf,
  winTypeOf,
} from "./core/roles";
export type { PaymentKind, Role, WinType } from "./core/roles";

// === Challenge ===
export { CHALLENGE_TIME_LIMIT, MISTAKE_LIMIT } from "./challenge/constants";

// === EXP ===
export { buildExpInfo, calculateExp, getLevel, getLevelProgress } from "./exp";
export type { ExpInfo } from "./exp";

// === Rules ===
export {
  DEFAULT_RULE_SETTINGS,
  ALL_YAKUMAN_RULES_ENABLED,
  pickRuleSettings,
  toYakumanRuleConfig,
  allowsDoubleYakuman,
  doubleWindJantouFu,
} from "./rules/settings";
export type { RuleSettings, YakumanRuleSettings } from "./rules/settings";
export { filterYakuForTable } from "./rules/sanma-yaku";
export { resolveSanmaTsumoTotals } from "./problem/score/sanma-tsumo";
export type { SanmaTsumoTotals } from "./problem/score/sanma-tsumo";
export {
  DEFAULT_SANMA_RULE_ID,
  DEFAULT_TABLE_FORMAT,
  SANMA_RULE_IDS,
  SANMA_RULES,
  TABLE_FORMATS,
  isSanmaRuleId,
  isTableFormat,
  resolveSanmaRuleId,
  tableFormatOf,
  toSanmaRuleConfig,
} from "./rules/sanma";
export type {
  SanmaRule,
  SanmaRuleId,
  SanmaScene,
  TableFormat,
} from "./rules/sanma";

// === Problem: Machi Score（聴牌形の点数計算） ===
export {
  generateTenpaiScoreQuestion,
  generateValidTenpaiScoreQuestion,
} from "./problem/tenpai-score/generator";
export {
  judgeMachiSelection,
  judgeMachiCellAnswer,
  machiCellKey,
} from "./problem/tenpai-score/judgement";
export type {
  MachiSelectionJudgement,
  MachiCellAnswer,
  MachiCellJudgementMode,
} from "./problem/tenpai-score/judgement";
export type {
  TenpaiScoreQuestion,
  TenpaiScoreWait,
  TenpaiScoreGeneratorOptions,
} from "./problem/tenpai-score/types";

// === Problem: Yaku Contrast（役の成立例と非成立例） ===
export {
  CONTRAST_YAKU_IDS,
  generateYakuNonExample,
  isContrastYakuId,
  yakuContrastOfAgari,
} from "./problem/yaku-contrast/generator";
export type {
  ContrastYakuId,
  YakuContrast,
  YakuNonExampleOptions,
} from "./problem/yaku-contrast/generator";

// === Problem: Archive（出題した問題の保存形式） ===
export {
  ARCHIVE_KINDS,
  ARCHIVE_SCHEMA_VERSION,
  ARCHIVE_SCHEMA_VERSIONS,
  SANMA_ARCHIVE_SCHEMA_VERSION,
  ARCHIVE_IDENTITY_VERSION,
} from "./problem/archive/types";
export type {
  ArchiveKind,
  ArchiveSchemaVersion,
  ArchivedFrom,
  ArchivedMeld,
  ArchivedHand,
  ArchivedRiichi,
  ArchivedSanma,
  AgariProblemPayload,
  TenpaiProblemPayload,
  PracticeProblemArchiveRequest,
  ArchiveValidationError,
  ArchiveRebuildError,
} from "./problem/archive/types";
export {
  toAgariProblemPayload,
  toTenpaiProblemPayload,
} from "./problem/archive/to-payload";
export {
  agariArchiveRequest,
  tableFormatOfPayload,
} from "./problem/archive/request";
export { parsePracticeProblemArchiveRequest } from "./problem/archive/validate";
export {
  rebuildAgariQuestion,
  rebuildTenpaiQuestion,
} from "./problem/archive/rebuild";
export { archiveIdentityInput } from "./problem/archive/identity";
export {
  PROBLEM_DRAFT_INPUT_ERRORS,
  parseProblemDraft,
} from "./problem/archive/draft";
export type {
  ProblemDraft,
  ProblemDraftError,
  ProblemDraftInputError,
} from "./problem/archive/draft";

export { compareNumbers } from "./core/compare";

// === Re-exports from @pai-forge/riichi-mahjong ===
export {
  HaiKind,
  MentsuType,
  FuroType,
  Tacha,
} from "@pai-forge/riichi-mahjong";
export { isHaiKindId } from "./core/type-guards";

export {
  compareHaiCode,
  formatMpsz,
  parseExtendedMpsz,
  sortHaiCodes,
  sortTehai,
  validateTehai13,
  validateTehai14,
  countDora,
  getDoraHai,
  getDoraNext,
  getPaymentTotal,
} from "@pai-forge/riichi-mahjong";
export type {
  Fu,
  Furo,
  HaiKindId,
  Kazehai,
  Tehai,
  Tehai13,
  Tehai14,
  CompletedMentsu,
  MachiType,
  Payment,
  RuleConfig,
  YakuResult,
  YakumanRuleConfig,
} from "@pai-forge/riichi-mahjong";
export {
  TEHAI_PATTERNS,
  detectAgariTehaiPatterns,
  detectTenpaiTehaiPatterns,
} from "./tehai-patterns/registry";
export { resolveMachiHenka } from "./tehai-patterns/machi-henka";
export type { MachiHenka, MachiHenkaKind } from "./tehai-patterns/machi-henka";
export { TEHAI_PATTERN_KEYS } from "./tehai-patterns/types";
export type {
  AgariTehaiPatternQuestion,
  TehaiPattern,
  TehaiPatternKey,
  TehaiPatternHit,
  TehaiPatternEvidence,
  TehaiPatternWaitComparison,
} from "./tehai-patterns/types";
