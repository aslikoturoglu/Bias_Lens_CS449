import { PRIMARY_BUTTON } from "../lib/ui.ts";

/** Shown on every card screen once all cards are done. */
export default function FinishCardsButton({
  testsFollow,
  onClick,
}: {
  testsFollow: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={PRIMARY_BUTTON}>
      {testsFollow ? "Finish the cards" : "Finish session"}
    </button>
  );
}
