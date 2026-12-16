import { usePracticeStart } from "../../../practice/endless/agari-score/yaku-practice-host";
import { Redirect, useRouter } from "expo-router";
import { YakuPracticeBoard } from "../../../practice/endless/agari-score/yaku-practice-sheet";
import { HandPresentationProvider } from "../../../practice/hand-presentation-provider";
import { LoadingIndicator } from "../../../components/load-state";

export default function YakuPracticePage() {
  const start = usePracticeStart();
  const router = useRouter();
  if (!start) return <Redirect href="/" />;
  return (
    <HandPresentationProvider fallback={<LoadingIndicator />}>
      <YakuPracticeBoard start={start} close={() => router.back()} />
    </HandPresentationProvider>
  );
}
