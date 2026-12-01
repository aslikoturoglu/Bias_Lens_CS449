const DEVICE_ID_KEY = "bl_device_id";

/**
 * Random UUID generated once per device and cached in localStorage, so a
 * future remote backend can tell devices apart. Not tied to a participant.
 */
export function getDeviceId(): string {
  if (typeof localStorage === "undefined") {
    return crypto.randomUUID();
  }
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(DEVICE_ID_KEY, id);
  return id;
}
