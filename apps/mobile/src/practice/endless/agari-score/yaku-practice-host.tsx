import {
  createContext,
  useState,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import { useRouter } from "expo-router";
import type { YakuPracticeLaunch } from "@mahjong-scoring/features/practice/use-yaku-practice";
export const LaunchContext = createContext<
  ((value: YakuPracticeLaunch) => void) | null
>(null);
const PendingContext = createContext<{
  value?: YakuPracticeLaunch;
  clear: () => void;
} | null>(null);

/** Expo の履歴には問題や回答を載せず、このスタック内で一度だけ受け渡す。 */
export function YakuPracticeHost({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<YakuPracticeLaunch>();
  const router = useRouter();
  function launch(next: YakuPracticeLaunch) {
    setValue(next);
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
export function usePracticeLaunch() {
  const pending = useContext(PendingContext);
  const [launched] = useState(pending?.value);
  useEffect(() => {
    if (launched && pending?.value === launched) pending.clear();
  }, [pending, launched]);
  return launched;
}
