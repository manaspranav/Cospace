import { useCallback, useEffect, useRef, useState } from "react";

export type NoticeState = { kind: "ok" | "warn"; text: string } | null;

// Pure timer manager so stale auto-dismiss timers from an earlier success
// notice can never wipe out a newer persistent warning notice.
export function createNoticeTimer(onExpire: () => void) {
  let timerId: ReturnType<typeof setTimeout> | null = null;

  return {
    schedule(durationMs: number) {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      timerId = setTimeout(() => {
        timerId = null;
        onExpire();
      }, durationMs);
    },
    cancel() {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
  };
}

export function useNotice() {
  const [notice, setNotice] = useState<NoticeState>(null);
  const timerRef = useRef<ReturnType<typeof createNoticeTimer> | null>(null);

  const getTimer = useCallback(() => {
    if (!timerRef.current) {
      timerRef.current = createNoticeTimer(() => setNotice(null));
    }
    return timerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      timerRef.current?.cancel();
    };
  }, []);

  const showSuccess = useCallback(
    (text: string, durationMs = 5000) => {
      setNotice({ kind: "ok", text });
      getTimer().schedule(durationMs);
    },
    [getTimer]
  );

  const showWarning = useCallback(
    (text: string) => {
      getTimer().cancel();
      setNotice({ kind: "warn", text });
    },
    [getTimer]
  );

  const dismiss = useCallback(() => {
    getTimer().cancel();
    setNotice(null);
  }, [getTimer]);

  return { notice, showSuccess, showWarning, dismiss };
}
