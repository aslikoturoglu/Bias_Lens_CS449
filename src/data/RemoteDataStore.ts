import type { DataStore } from "./DataStore.ts";

const NOT_CONFIGURED = "Remote backend not configured yet";

/**
 * Placeholder for a future database-backed store (see docs/DATABASE_PLAN.md).
 * Selected via VITE_DATA_BACKEND=remote. Every method throws until a real
 * implementation (e.g. Supabase) replaces this class — components never
 * need to change, since they only depend on the DataStore interface.
 */
export class RemoteDataStore implements DataStore {
  createParticipant: DataStore["createParticipant"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  getParticipant: DataStore["getParticipant"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listParticipants: DataStore["listParticipants"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  updateParticipant: DataStore["updateParticipant"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  deleteParticipant: DataStore["deleteParticipant"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  upsertContact: DataStore["upsertContact"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  getContact: DataStore["getContact"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listContacts: DataStore["listContacts"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  createSession: DataStore["createSession"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  endSession: DataStore["endSession"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  getSession: DataStore["getSession"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listSessionsByParticipant: DataStore["listSessionsByParticipant"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listAllSessions: DataStore["listAllSessions"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  logEvent: DataStore["logEvent"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listEvents: DataStore["listEvents"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  saveCardResult: DataStore["saveCardResult"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listCardResults: DataStore["listCardResults"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  saveQrTrial: DataStore["saveQrTrial"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listQrTrials: DataStore["listQrTrials"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  clearQrTrials: DataStore["clearQrTrials"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  saveLensChallengeResult: DataStore["saveLensChallengeResult"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  listLensChallengeResults: DataStore["listLensChallengeResults"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportParticipantsCsv: DataStore["exportParticipantsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportCardResultsCsv: DataStore["exportCardResultsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportEventsCsv: DataStore["exportEventsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportContactsCsv: DataStore["exportContactsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportQrTrialsCsv: DataStore["exportQrTrialsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportLensResultsCsv: DataStore["exportLensResultsCsv"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  exportJsonBackup: DataStore["exportJsonBackup"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  importJsonBackup: DataStore["importJsonBackup"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
  resetAllData: DataStore["resetAllData"] = () => {
    throw new Error(NOT_CONFIGURED);
  };
}
