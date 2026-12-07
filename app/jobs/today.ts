import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const serverDay = () => new Date().toISOString().slice(0, 10);
function localDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    .toISOString()
    .slice(0, 10);
}

/** Today as YYYY-MM-DD: the server's day on hydration, then the jobseeker's local day. */
export function useToday() {
  return useSyncExternalStore(subscribe, localDay, serverDay);
}
