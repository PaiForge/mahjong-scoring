import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type {
  RuleSettings,
  ScoreQuestion,
  UserAnswer,
} from "@mahjong-scoring/core";
import type { ScorePracticeModeFlags } from "./score/generator-options";
import type { PracticeQuotaSource } from "../quota/use-practice-quota-control";
import type { BeginPracticeQuestionResult } from "../quota/answer";
import { createAgariScoreStore } from "./score/use-agari-score-store";
import {
  loadPracticeQuestions,
  questionIdentity,
  type PracticeTopic,
} from "./yaku-practice";

export interface PracticeSheetProps {
  topic: PracticeTopic;
  close: () => void;
  children: (entry: ReactNode) => ReactNode;
}

/** 実践の結果だけが入口を提供する。子の結果は再び null に戻して入れ子を防ぐ。 */
export const YakuPracticeContext = createContext<{
  Sheet: ComponentType<PracticeSheetProps>;
  origin?: ScoreQuestion;
  mode: ScorePracticeModeFlags;
} | null>(null);

/** 1問目の許可を取ってから盤面へ渡す。遷移先で再取得・再消費しない。 */
export interface YakuPracticeStart {
  topic: PracticeTopic;
  mode: ScorePracticeModeFlags;
  rules: RuleSettings;
  useBoard: ReturnType<typeof createAgariScoreStore>;
  questions: ScoreQuestion[];
  seen: string[];
  size: number;
  quota?: BeginPracticeQuestionResult;
}

/** 親と別の採点ストアを使う。上限拒否で親の解説が消えないように
 * 共有ゲートの表示状態は残数照会だけで更新し、消費先は常に和了形とする。
 * 先読み・再描画・自動送りでは消費せず、明示操作の直後に1問だけ許可を取る。 */
export function useYakuPractice(
  initialTopic: PracticeTopic,
  origin: ScoreQuestion | undefined,
  site: string,
  getRules: () => RuleSettings,
  source: PracticeQuotaSource,
  refresh: () => Promise<void>,
  answerMode: ScorePracticeModeFlags,
  start?: YakuPracticeStart,
) {
  // 置く側が描画のたびに作る題材で、候補の取得をやり直さない
  const [topic] = useState(initialTopic);
  const [rules] = useState(() => start?.rules ?? getRules());
  const [mode] = useState(answerMode);
  const [useStore] = useState(
    () => start?.useBoard ?? createAgariScoreStore(() => rules),
  );
  const board = useStore();
  const [questions, setQuestions] = useState<ScoreQuestion[]>(
    start?.questions ?? [],
  );
  const [quota, setQuota] = useState<BeginPracticeQuestionResult | undefined>(
    start?.quota,
  );
  const [seen, setSeen] = useState(
    () => start?.seen ?? (origin ? [questionIdentity(origin)] : []),
  );
  const [index, setIndex] = useState(start ? 1 : 0);
  const [size, setSize] = useState(start?.size ?? 0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const lock = useRef(false);
  // 次の問題の許可が取れた時だけ直前の判定を確定する。開示は誤答と区別する。
  const [previous, setPrevious] = useState<(boolean | undefined)[]>([]);
  const verdicts = board.isAnswered
    ? [...previous, board.judgementResult?.isCorrect]
    : previous;
  const complete = index > 0 && index === size && board.isAnswered;
  const preparing = index === 0 || complete;
  useEffect(() => {
    if (!preparing) return;
    let active = true;
    async function prepare() {
      const remaining = await source.peek("agari-score");
      if (!active) return;
      if (!remaining) throw new Error("Unknown quota");
      setQuota(remaining);
      if (!remaining.allowed || seen.length >= 100) return;
      const batch = await loadPracticeQuestions(site, topic, rules, seen);
      if (active) setQuestions(batch);
    }
    void prepare().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [preparing, seen, topic, rules, site, source, retry]);

  const count = Math.min(
    questions.length,
    100 - seen.length,
    quota?.remaining === "unlimited" ? 3 : (quota?.remaining ?? 0),
  );
  async function next() {
    const question = questions[0];
    if (!question || !count || lock.current || (!board.isAnswered && index > 0))
      return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      // 消費が確定してから応答だけが失われた可能性がある。同じ問題で
      // 再度消費しないよう、通常練習同様に通信障害時はこの1問を許可する。
      // 以後の問題は解説を開いた時点で残数を確認し直してから提示する。
      const outcome = await source
        .ask("agari-score")
        .catch(() => ({ kind: "unverified" as const }));
      if (outcome.kind === "rateLimited") {
        setFailed(true);
        return;
      }
      const answer = outcome.kind === "answer" ? outcome.answer : undefined;
      setQuota(answer);
      if (answer && !answer.allowed) return;
      const position = preparing ? 1 : index + 1;
      const target = preparing ? count : size;
      const nextSize = !answer
        ? position
        : answer.remaining === "unlimited"
          ? target
          : Math.min(target, position + answer.remaining);
      const nextSeen = [...seen, questionIdentity(question)];
      const remaining = answer ? questions.slice(1) : [];
      setSize(nextSize);
      setIndex(position);
      setPrevious(preparing ? [] : verdicts);
      if (preparing) useStore.setState({ stats: { correct: 0, total: 0 } });
      setSeen(nextSeen);
      setQuestions(remaining);
      board.setQuestion(question);
      if (!index)
        return {
          topic,
          mode,
          rules,
          useBoard: useStore,
          questions: remaining,
          seen: nextSeen,
          size: nextSize,
          quota: answer,
        };
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
      void refresh();
    }
  }
  return {
    board,
    index,
    size,
    complete,
    verdicts,
    quota,
    busy,
    failed,
    count,
    mode,
    next,
    submit: (answer: UserAnswer) => board.submitAnswer(answer, mode),
    retry: () => {
      setFailed(false);
      setRetry((v) => v + 1);
    },
  };
}

/** シートを閉じてから遅れて届いた許可で別画面へ移動しない。 */
export function useYakuPracticeEntry(
  topic: PracticeTopic,
  close: () => void,
  launch: ((start: YakuPracticeStart) => void) | null,
  site: string,
  getRules: () => RuleSettings,
  source: PracticeQuotaSource,
  refresh: () => Promise<void>,
) {
  const practice = useContext(YakuPracticeContext)!;

  const session = useYakuPractice(
    topic,
    practice.origin,
    site,
    getRules,
    source,
    refresh,
    practice.mode,
  );
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function begin() {
    if (!launch) return;
    const start = await session.next();
    if (start && live.current) {
      close();
      launch(start);
    }
  }
  const visible =
    !!launch &&
    (session.failed || session.quota?.remaining === 0 || session.count > 0);
  return { session, begin, visible };
}
