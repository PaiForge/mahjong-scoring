import { isPracticeBlocked } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { usePracticeLaunch } from "../../../practice/endless/agari-score/yaku-practice-host";
import { Redirect, useRouter } from "expo-router";
import {
  YakuPracticeBoard,
  YakuPracticePaywall,
} from "../../../practice/endless/agari-score/yaku-practice-sheet";
import { HandPresentationProvider } from "../../../practice/hand-presentation-provider";
import { LoadingIndicator } from "../../../components/load-state";

export default function YakuPracticePage() {
  const launched = usePracticeLaunch();
  const router = useRouter();
  const close = () => router.back();
  if (!launched) return <Redirect href="/" />;
  if (isPracticeBlocked(launched)) {
    return <YakuPracticePaywall blocked={launched} close={close} />;
  }
  return (
    <HandPresentationProvider fallback={<LoadingIndicator />}>
      <YakuPracticeBoard start={launched} close={close} />
    </HandPresentationProvider>
  );
}
