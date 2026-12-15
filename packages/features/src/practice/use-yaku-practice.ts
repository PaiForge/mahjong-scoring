import {
  createContext,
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
import type { PracticeQuotaSource } from "../quota/use-practice-quota-control";
import type { BeginPracticeQuestionResult } from "../quota/answer";
import { createAgariScoreStore } from "./score/use-agari-score-store";
import { loadPracticeQuestions, questionIdentity } from "./yaku-practice";

export interface PracticeSheetProps {
  name: string;
  close: () => void;
  children: (entry: ReactNode) => ReactNode;
}

/** 実践の結果だけが入口を提供する。子の結果は再び null に戻して入れ子を防ぐ。 */
export const YakuPracticeContext = createContext<{
  Sheet: ComponentType<PracticeSheetProps>;
  origin?: ScoreQuestion;
} | null>(null);

const mode = {
  requireYaku: false,
  requireHanFu: false,
  exactHan: false,
  requireFuForMangan: false,
};

/** 親と別の採点ストアを使う。上限拒否で親の解説が消えないように
 * 共有ゲートの表示状態は残数照会だけで更新し、消費先は常に和了形とする。
 * 先読み・再描画・自動送りでは消費せず、明示操作の直後に1問だけ許可を取る。 */
export function useYakuPractice(
  name: string,
  origin: ScoreQuestion | undefined,
  site: string,
  getRules: () => RuleSettings,
  source: PracticeQuotaSource,
  refresh: () => Promise<void>,
) {
  const [rules] = useState(getRules);
  const [useStore] = useState(() => createAgariScoreStore(() => rules));
  const board = useStore();
  const [questions, setQuestions] = useState<ScoreQuestion[]>([]);
  const [quota, setQuota] = useState<BeginPracticeQuestionResult>();
  const [seen, setSeen] = useState(() =>
    origin ? [questionIdentity(origin)] : [],
  );
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const lock = useRef(false);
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
      const batch = await loadPracticeQuestions(site, name, rules, seen);
      if (active) setQuestions(batch);
    }
    void prepare().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [preparing, seen, name, rules, site, source, retry]);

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
      setSize(
        !answer
          ? position
          : answer.remaining === "unlimited"
            ? target
            : Math.min(target, position + answer.remaining),
      );
      setIndex(position);
      if (preparing) useStore.setState({ stats: { correct: 0, total: 0 } });
      setSeen([...seen, questionIdentity(question)]);
      setQuestions(answer ? questions.slice(1) : []);
      board.setQuestion(question);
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
