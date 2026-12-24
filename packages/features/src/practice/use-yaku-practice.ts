import {
  omitPromptedYaku,
  type YakuAnswerRecord,
} from "../yaku-weakness/record";
import {
  createContext,
  createElement,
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
  fuBreakdownPracticeTopics,
  loadPracticeQuestions,
  promptedYakuIds,
  questionIdentity,
  withYakuNonExample,
  type PracticeTopic,
} from "./yaku-practice";

export interface PracticeSheetProps {
  topic: PracticeTopic;
  close: () => void;
  children: (entry: ReactNode) => ReactNode;
  /**
   * 候補が無い・取得できないときに、入口の代わりに出すもの（レッスンの章末の、
   * 和了形の点数計算へ送る従来のボタン）。渡すと、候補の有無が分かるまでは
   * `pending` を出し、分かってから入口かこれのどちらかを出す（先に出して差し替えると、
   * 押そうとしたボタンが別の動きのボタンに変わる）。`null` は「代わりは無いが待つ」。
   */
  fallback?: ReactNode;
  /** `fallback` を渡したとき、候補の有無が分かるまで出すもの */
  pending?: ReactNode;
}

/** 実践の結果だけが入口を提供する。子の結果は再び null に戻して入れ子を防ぐ。 */
export const YakuPracticeContext = createContext<{
  Sheet: ComponentType<PracticeSheetProps>;
  origin?: ScoreQuestion;
  fromAnalysis?: boolean;
  mode: ScorePracticeModeFlags;
} | null>(null);

/** 1問目の許可を取ってから盤面へ渡す。遷移先で再取得・再消費しない。 */
export interface YakuPracticeStart {
  topic: PracticeTopic;
  backKey?: "backToLesson" | "backToAnalysis" | "back";
  mode: ScorePracticeModeFlags;
  rules: RuleSettings;
  useBoard: ReturnType<typeof createAgariScoreStore>;
  questions: ScoreQuestion[];
  seen: string[];
  size: number;
  quota?: BeginPracticeQuestionResult;
  /** 盤面で 1 問使うたびに、マウントしたままの入口へ残りを知らせる。戻ったときに古い残りを見せない */
  onQuota?: (quota: BeginPracticeQuestionResult) => void;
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
  onYakuAnswered?: (record: YakuAnswerRecord) => void,
) {
  // 置く側が描画のたびに作る題材で、候補の取得をやり直さない
  const [topic] = useState(initialTopic);
  const [rules] = useState(() => start?.rules ?? getRules());
  const [mode] = useState(answerMode);
  // 題材の名前で答えが分かる役は、苦手な役の記録に数えない
  const [reportYaku] = useState(
    () =>
      onYakuAnswered &&
      ((record: YakuAnswerRecord) => {
        const rest = omitPromptedYaku(record, promptedYakuIds(topic));
        if (rest) onYakuAnswered(rest);
      }),
  );
  const [useStore] = useState(
    () =>
      start?.useBoard ??
      createAgariScoreStore(() => rules, undefined, reportYaku),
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
  // 最初の候補の取得（成否を問わず）が終わったか
  const [ready, setReady] = useState(false);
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
      // 対照役の題材は、付く手の並びに付かない手を確率で混ぜる
      if (active) setQuestions(withYakuNonExample(batch, topic, rules));
    }
    void prepare()
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setReady(true);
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
  async function advance(launch: boolean) {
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
      if (answer) start?.onQuota?.(answer);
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
      if (launch) {
        // 元のページはマウントしたまま。盤面の進行状態は入口から切り離す。
        const useBoard = createAgariScoreStore(
          () => rules,
          undefined,
          reportYaku,
        );
        useBoard.getState().setQuestion(question);
        setQuestions([]);
        setReady(false);
        setRetry((v) => v + 1);
        return {
          topic,
          mode,
          rules,
          useBoard,
          questions: remaining,
          seen: nextSeen,
          size: nextSize,
          quota: answer,
          onQuota: setQuota,
        };
      }
      setSize(nextSize);
      setIndex(position);
      setPrevious(preparing ? [] : verdicts);
      if (preparing) useStore.setState({ stats: { correct: 0, total: 0 } });
      setSeen(nextSeen);
      setQuestions(remaining);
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
    verdicts,
    quota,
    busy,
    failed,
    ready,
    count,
    mode,
    next: () => advance(false),
    launch: () => advance(true),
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
  onYakuAnswered?: (record: YakuAnswerRecord) => void,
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
    undefined,
    onYakuAnswered,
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
    const start = await session.launch();
    if (start && live.current) {
      close();
      const backKey =
        topic.kind === "lesson"
          ? "backToLesson"
          : practice.fromAnalysis
            ? "backToAnalysis"
            : "back";
      launch({ ...start, backKey });
    }
  }
  const visible =
    !!launch &&
    (session.failed || session.quota?.remaining === 0 || session.count > 0);
  return { session, begin, visible };
}

/**
 * シートが出すものを決める（入口・代わりのもの・待ちの表示）
 * 入口の出し分け
 *
 * `fallback` を渡さない置き場所（役一覧）は、出せるときだけ入口を出す。
 * 渡した置き場所は、候補の有無が分かるまで `pending`、分かったら候補があって取得にも
 * 成功したときだけ入口、それ以外は `fallback`（再試行のボタンは出さない。代わりの
 * ボタンが常に使えるため）。無料枠を使い切ったときは入口の側がその案内を出す。
 */
export function practiceEntryContent(
  {
    session,
    visible,
  }: Pick<ReturnType<typeof useYakuPracticeEntry>, "session" | "visible">,
  entry: () => ReactNode,
  { fallback, pending }: Pick<PracticeSheetProps, "fallback" | "pending">,
): ReactNode {
  if (fallback === undefined) return visible ? entry() : null;
  if (!session.ready) return pending ?? null;
  return visible && !session.failed ? entry() : fallback;
}

/** 入口を用意するのに要る、アプリごとの口（{@link useYakuPracticeEntry} の引数と同じもの） */
export interface PracticeEntryPorts {
  /** 練習の盤面を開く。受け皿の無い画面では `null` */
  readonly launch: ((start: YakuPracticeStart) => void) | null;
  readonly site: string;
  readonly getRules: () => RuleSettings;
  readonly source: PracticeQuotaSource;
  readonly refresh: () => Promise<void>;
  readonly onYakuAnswered?: (record: YakuAnswerRecord) => void;
}

/** 練習を始める 1 行 */
export interface PracticeEntryRow {
  readonly topic: PracticeTopic;
  /** 続けて解ける問題数（無料枠の残りが少なければ減る） */
  readonly count: number;
  readonly begin: () => Promise<void>;
}

/** 並べた入口に出すもの一式 */
export interface PracticeEntryList {
  readonly rows: readonly PracticeEntryRow[];
  /** どれかの行が 1 問目の許可を待っている。待つ間はほかの行も押せなくする */
  readonly busy: boolean;
  /** 無料枠の残り。回数制限の無い人と、行が 1 つも無いときは undefined */
  readonly remaining?: number;
  /** 行の下に 1 回だけ出す断り */
  readonly notice?:
    | { readonly kind: "exhausted"; readonly signedIn: boolean }
    | { readonly kind: "failed"; readonly retry: () => void };
}

type TopicEntry = ReturnType<typeof useYakuPracticeEntry> & {
  readonly topic: PracticeTopic;
};

/**
 * 題材ごとに用意した入口を、行と 1 つの断りにまとめる
 * 入口の一覧
 *
 * 無料枠はどの題材で始めても同じ枠から引くので、残り・使い切り・取得の失敗を題材の
 * 数だけ繰り返さない。残りは題材ごとに照会した時刻が違い、先に使った分が片方にしか
 * 反映されていないことがあるため、少ないほうを採る。
 *
 * 全部の題材の候補がそろうまでは何も出さない。先に届いた行から出すと、後の行が
 * 割り込んで、押そうとした行がずれる。
 *
 * @returns 出すものが無ければ undefined
 */
export function resolvePracticeEntryList(
  entries: readonly TopicEntry[],
): PracticeEntryList | undefined {
  if (!entries.some(({ visible }) => visible)) return undefined;
  if (!entries.every(({ session }) => session.ready)) return undefined;
  const busy = entries.some(({ session }) => session.busy);
  const spent = entries.find(({ session }) => session.quota?.remaining === 0);
  if (spent) {
    return {
      rows: [],
      busy,
      notice: {
        kind: "exhausted",
        signedIn: spent.session.quota?.signedIn ?? false,
      },
    };
  }
  const startable = entries.filter(({ session }) => session.count > 0);
  const failed = entries.filter(({ session }) => session.failed);
  const remainings = entries.flatMap(({ session }) =>
    typeof session.quota?.remaining === "number"
      ? [session.quota.remaining]
      : [],
  );
  return {
    rows: startable.map(({ topic, session, begin }) => ({
      topic,
      count: session.count,
      begin,
    })),
    busy,
    remaining:
      startable.length > 0 && remainings.length > 0
        ? Math.min(...remainings)
        : undefined,
    notice:
      failed.length > 0
        ? {
            kind: "failed",
            retry: () => {
              for (const { session } of failed) session.retry();
            },
          }
        : undefined,
  };
}

/**
 * 並べた題材の入口をまとめて用意し、一覧にして渡す
 * 入口の一覧の用意
 *
 * 題材の数だけフックが要るが、数は問題によって変わる。題材 1 つを 1 段の入れ子に
 * して、どの段もフックを 1 回ずつ呼ぶ形にする。
 */
export function PracticeEntryCollector({
  topics: [topic, ...rest],
  ports,
  collected = [],
  children,
}: {
  readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
  readonly ports: PracticeEntryPorts;
  readonly collected?: readonly TopicEntry[];
  readonly children: (list: PracticeEntryList | undefined) => ReactNode;
}): ReactNode {
  const entry = useYakuPracticeEntry(
    topic,
    () => {},
    ports.launch,
    ports.site,
    ports.getRules,
    ports.source,
    ports.refresh,
    ports.onYakuAnswered,
  );
  const entries = [...collected, { ...entry, topic }];
  const [next, ...others] = rest;
  return next === undefined
    ? children(resolvePracticeEntryList(entries))
    : createElement(PracticeEntryCollector, {
        topics: [next, ...others],
        ports,
        collected: entries,
        children,
      });
}

/**
 * 符の内訳の下で、表示中の和了を除いて合計符・待ちの練習を用意する。
 * 聴牌形では選択したマスごとに和了が違うため、親の盤面からは元問が渡らない。
 *
 * @param Rows 入口の一覧を描くアプリごとの部品
 */
export function FuPracticeEntries({
  question,
  Rows,
}: {
  readonly question: ScoreQuestion;
  readonly Rows: ComponentType<{
    readonly topics: readonly [PracticeTopic, ...PracticeTopic[]];
  }>;
}) {
  const practice = useContext(YakuPracticeContext);
  if (!practice) return null;
  const [topic, ...rest] = fuBreakdownPracticeTopics(question);
  if (topic === undefined) return null;
  return createElement(YakuPracticeContext.Provider, {
    key: questionIdentity(question),
    value: { ...practice, origin: question },
    children: createElement(Rows, { topics: [topic, ...rest] }),
  });
}
