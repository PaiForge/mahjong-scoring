import {
  createContext,
  useState,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import { useRouter } from "expo-router";
import type { YakuPracticeStart } from "@mahjong-scoring/features/practice/use-yaku-practice";
export const LaunchContext = createContext<
  ((start: YakuPracticeStart) => void) | null
>(null);
const PendingContext = createContext<{
  value?: YakuPracticeStart;
  clear: () => void;
} | null>(null);

/** Expo の履歴には問題や回答を載せず、このスタック内で一度だけ受け渡す。 */
export function YakuPracticeHost({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<YakuPracticeStart>();
  const router = useRouter();
  function launch(start: YakuPracticeStart) {
    setValue(start);
    router.push("/practice/yaku-practice");
  }
  return (
    <LaunchContext.Provider value={launch}>
      <PendingContext.Provider
        value={{ value, clear: () => setValue(undefined) }}
      >
        {children}
      </PendingContext.Provider>
    </LaunchContext.Provider>
  );
}
export function usePracticeStart() {
  const pending = useContext(PendingContext);
  const [start] = useState(pending?.value);
  useEffect(() => {
    if (start && pending?.value === start) pending.clear();
  }, [pending, start]);
  return start;
}
