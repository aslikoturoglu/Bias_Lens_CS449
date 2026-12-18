import { CloudError } from "../data/cloudApi.ts";

/** Plain-language text for a failed registration. */
export function registrationErrorText(error: unknown): string {
  const code = error instanceof CloudError ? error.code : "";
  switch (code) {
    case "offline":
      return "No connection to the study database. Check the internet connection and try again.";
    case "invalid_code":
      return "The registration code is wrong. Ask the team for the current code.";
    case "remote_closed":
      return "The online study is not open right now. Please try again later.";
    case "range_full":
      return "The study has reached its maximum number of participants.";
    default:
      return "Could not save this participant. Please try again.";
  }
}
