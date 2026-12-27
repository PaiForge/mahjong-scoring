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
  YAKU_PRACTICE_SEEN_LIMIT,
  fuBreakdownPracticeTopics,
  loadPracticeQuestions,
  promptedYakuIds,
  questionIdentity,
  withYakuNonExample,
  type PracticeTopic,
} from "./yaku-practice";

export interface PracticeSheetProps {
  topic: PracticeTopic;
  /**
   * 候補が無い・取得できないときに、入口の代わりに出すもの（レッスンの章末の、
   * 和了形の点数計算へ送る従来のボタン）。候補の有無が分かるまでは `pending` を
   * 出し、分かってから入口かこれのどちらかを出す（先に出して差し替えると、
   * 押そうとしたボタンが別の動きのボタンに変わる）。
   */
  fallback: ReactNode;
  /** 候補の有無が分かるまで出すもの */
  pending?: ReactNode;
}

/**
 * 解説から始める 3 問の練習（「◯◯の手を3問練習」）の入口を、その場所に出すかどうか
 * 3 問練習の入口の表示条件
 *
 * 値があれば入口を出し、null なら出さない。決まりは web とアプリで同じ。
 *
 * 入口を出す場所:
 *
 * - 和了形・聴牌形の点数計算と、本日の問題の答え合わせ。符の内訳の下（合計符と、
 *   符の付く待ちの形）と、役を押して開く役一覧のその役の下に 1 行ずつ
 * - 苦手な役のページとレッスンの末尾。練習を始めること自体が目的なので、行ではなく
 *   見出しとボタンの入口（`YakuPracticeSheet`）
 *
 * 出さない場所: 3 問の練習の中の答え合わせ、記録として見返す結果ページ、独立した
 * 役一覧のページ。
 *
 * @design 3 問の練習の中では、別の題材の入口を出さない
 *
 * 3 問の練習は「元の解答に戻る」で元の問題へ帰る寄り道なので、その中から別の練習へ
 * 入れると、どの解答へ戻るのかが分からなくなり、始めた 3 問も途中で終わる。同じ題材を
 * 続けたい人には、解き終えた画面の「さらに◯問」がある。
 *
 * 練習中に別の題材でつまずいても、その場では移れない。必要になったら、解き終えた画面に
 * だけ間違えた問題の題材を出し、今の練習と入れ替える（戻り先は元の解答のまま）。
 *
 * 練習の盤面はこの Provider の外に描く。Provider の中に移すと入口が出てしまう。
 */
export const YakuPracticeContext = createContext<{
  origin?: ScoreQuestion;
  fromAnalysis?: boolean;
  mode: ScorePracticeModeFlags;
} | null>(null);

type PracticeBackKey = "backToLesson" | "backToAnalysis" | "back";

/** 1問目の許可を取ってから盤面へ渡す。遷移先で再取得・再消費しない。 */
export interface YakuPracticeStart {
  topic: PracticeTopic;
  backKey?: PracticeBackKey;
  mode: ScorePracticeModeFlags;
  rules: RuleSettings;
  useBoard: ReturnType<typeof createAgariScoreStore>;
  questions: ScoreQuestion[];
  seen: string[];
  size: number;
  quota?: BeginPracticeQuestionResult;
}

/**
 * 1 問目の許可を求めたら無料枠を使い切っていた。盤面の代わりに案内（ペイウォール）を開く
 * 無料枠切れの練習
 */
export interface YakuPracticeBlocked {
  readonly topic: PracticeTopic;
  readonly backKey?: PracticeBackKey;
  /** 使い切った 1 日の上限 */
  readonly limit: number;
  readonly signedIn: boolean;
}

/** 入口を押した結果、受け皿が元のページの代わりに開くもの */
export type YakuPracticeLaunch = YakuPracticeStart | YakuPracticeBlocked;

/** 盤面ではなく、無料枠切れの案内を開くか */
export function isPracticeBlocked(
  value: YakuPracticeLaunch,
): value is YakuPracticeBlocked {
  return "limit" in value;
}

/**
 * 出している入口と盤面の、残りの受け取り口
 * 無料枠の残りの共有
 *
 * 入口は題材ごとに残りを持ち、元の画面はマウントしたまま練習の後ろに隠れる。符の内訳と
 * 役一覧のように別の場所の入口から解いても同じ枠が減るので、消費の返事を全部に配り、
 * 戻ったときに解けない問題数を行に出さない。
 */
const quotaListeners = new Set<(quota: BeginPracticeQuestionResult) => void>();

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
  useEffect(() => {
    quotaListeners.add(setQuota);
    return () => {
      quotaListeners.delete(setQuota);
    };
  }, []);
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
      // 解き終えた後は、次を始められないなら候補も要らない。入口では使い切って
      // いても取る（候補のある題材だけを出し、押したときに案内を開くため）
      if (
        (complete && !remaining.allowed) ||
        seen.length >= YAKU_PRACTICE_SEEN_LIMIT
      )
        return;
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
  }, [preparing, complete, seen, topic, rules, site, source, retry]);

  // 無料枠を考えずに続けて出せる数
  const available = Math.min(
    questions.length,
    YAKU_PRACTICE_SEEN_LIMIT - seen.length,
  );
  const count = Math.min(
    available,
    quota?.remaining === "unlimited" ? available : (quota?.remaining ?? 0),
  );
  async function advance(
    launch: boolean,
  ): Promise<YakuPracticeLaunch | undefined> {
    const question = questions[0];
    // 入口は手元の残りが 0 でも許可を聞く。ログイン・購入・日付の変わり目で枠が
    // 戻っていれば始まり、本当に使い切っていれば消費されずに断られる
    if (
      !question ||
      (!launch && !count) ||
      lock.current ||
      (!board.isAnswered && index > 0)
    )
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
      if (answer) for (const listen of quotaListeners) listen(answer);
      if (answer && !answer.allowed) {
        return launch && typeof answer.limit === "number"
          ? { topic, limit: answer.limit, signedIn: answer.signedIn }
          : undefined;
      }
      const position = preparing ? 1 : index + 1;
      const target = preparing ? available : size;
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
    available,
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
  launch: ((value: YakuPracticeLaunch) => void) | null,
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
    const opened = await session.launch();
    if (opened && live.current) {
      close();
      const backKey =
        topic.kind === "lesson"
          ? "backToLesson"
          : practice.fromAnalysis
            ? "backToAnalysis"
            : "back";
      launch({ ...opened, backKey });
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
 * 候補の有無が分かるまで `pending`、分かったら候補があって取得にも成功したときだけ
 * 入口、それ以外は `fallback`（再試行のボタンは出さない。代わりのボタンが常に
 * 使えるため）。無料枠を使い切ったときは、候補によらず入口の側がその案内を出す。
 */
export function practiceEntryContent(
  {
    session,
    visible,
  }: Pick<ReturnType<typeof useYakuPracticeEntry>, "session" | "visible">,
  entry: () => ReactNode,
  { fallback, pending }: Pick<PracticeSheetProps, "fallback" | "pending">,
): ReactNode {
  if (!session.ready) return pending ?? null;
  const spent = session.quota?.remaining === 0;
  return visible && (spent || !session.failed) ? entry() : fallback;
}

/** 入口を用意するのに要る、アプリごとの口（{@link useYakuPracticeEntry} の引数と同じもの） */
export interface PracticeEntryPorts {
  /** 練習の盤面を開く。受け皿の無い画面では `null` */
  readonly launch: ((value: YakuPracticeLaunch) => void) | null;
  /** 盤面や案内を開く直前に呼ぶ（入口を置いた役一覧のモーダルを閉じる） */
  readonly onLaunch?: () => void;
  readonly site: string;
  readonly getRules: () => RuleSettings;
  readonly source: PracticeQuotaSource;
  readonly refresh: () => Promise<void>;
  readonly onYakuAnswered?: (record: YakuAnswerRecord) => void;
}

/** 練習を始める 1 行 */
export interface PracticeEntryRow {
  readonly topic: PracticeTopic;
  /**
   * 続けて解ける問題数。無料枠の残りが少なければ減る。使い切っていれば候補の数
   * （押すと案内が開き、枠が戻っていればその数を解ける）
   */
  readonly count: number;
  readonly begin: () => Promise<void>;
}

/** 並べた入口に出すもの一式 */
export interface PracticeEntryList {
  readonly rows: readonly PracticeEntryRow[];
  /** どれかの行が 1 問目の許可を待っている。待つ間はほかの行も押せなくする */
  readonly busy: boolean;
  /** 取得に失敗した題材だけを取り直す。失敗が無ければ undefined */
  readonly retry?: () => void;
}

type TopicEntry = ReturnType<typeof useYakuPracticeEntry> & {
  readonly topic: PracticeTopic;
};

/**
 * 題材ごとに用意した入口を、行と 1 つの失敗の断りにまとめる
 * 入口の一覧
 *
 * 全部の題材の候補がそろうまでは何も出さない。先に届いた行から出すと、後の行が
 * 割り込んで、押そうとした行がずれる。
 *
 * @design 無料枠の残りも、使い切ったことも出さない
 *
 * 内訳や役の説明を読んでいる人には、始める前の残数は雑音になる。残りが少なければ
 * 行の問題数が減り、使い切っていれば行を押したときに通常の練習と同じ案内
 * （ペイウォール）が開く。練習の中では解答のたびに残りを出す。
 *
 * @returns 出すものが無ければ undefined
 */
export function resolvePracticeEntryList(
  entries: readonly TopicEntry[],
): PracticeEntryList | undefined {
  if (!entries.some(({ visible }) => visible)) return undefined;
  if (!entries.every(({ session }) => session.ready)) return undefined;
  const rows = entries.flatMap(({ topic, session, begin }) => {
    const count =
      session.quota?.remaining === 0 ? session.available : session.count;
    return count > 0 ? [{ topic, count, begin }] : [];
  });
  const failed = entries.filter(({ session }) => session.failed);
  if (rows.length === 0 && failed.length === 0) return undefined;
  return {
    rows,
    busy: entries.some(({ session }) => session.busy),
    retry:
      failed.length > 0
        ? () => {
            for (const { session } of failed) session.retry();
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
    ports.onLaunch ?? (() => {}),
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
