import { Link } from "react-router";
import CenterMessage from "../components/CenterMessage.tsx";
import type { Participant } from "../data/types.ts";
import { participantPath } from "../lib/inAppTests.ts";
import { PRIMARY_BUTTON } from "../lib/ui.ts";

/** Shown to the facilitator once the database has assigned the ID: the paper
 * forms need it before the activity (and its clock) starts. */
export default function RegisteredNotice({
  participant,
}: {
  participant: Participant;
}) {
  const { id, condition, setOrder } = participant;
  const cards = condition === "cards";
  return (
    <CenterMessage done>
      <h1 className="text-3xl font-bold text-slate-900">{id}</h1>
      <p className="text-sm text-slate-700">
        Condition:{" "}
        <strong>{cards ? "Cards (Bias Lens)" : "Information sheet"}</strong>
        <br />
        Set order: <strong>{setOrder}</strong>
      </p>
      <p className="max-w-sm text-sm text-slate-600">
        Write {id} on the paper forms and give the first test (Set{" "}
        {setOrder[0]}) before you continue.
      </p>
      <Link to={participantPath(participant)} className={PRIMARY_BUTTON}>
        {cards ? "Open the QR scanner" : "Open the information sheet"}
      </Link>
    </CenterMessage>
  );
}
