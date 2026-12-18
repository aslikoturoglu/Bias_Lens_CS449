import CenterMessage from "../components/CenterMessage.tsx";
import { UnsavedNotice } from "./study/StudyDone.tsx";

/** Where a remote participant lands after choosing to stop. */
export default function EndedPage() {
  return (
    <CenterMessage>
      <h1 className="text-xl font-bold text-slate-900">You have left the study</h1>
      <UnsavedNotice />
      <p>Thank you for your time. You can close this page.</p>
    </CenterMessage>
  );
}
