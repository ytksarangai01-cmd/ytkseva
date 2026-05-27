import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiGet, getAuthToken, setLocalWriteMarker } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const POLL_MS = 8000;

interface SyncCtx {
  /** Increments when server data changed (another PC or tab). */
  revision: number;
  lastSyncedAt: Date | null;
  connected: boolean;
  markLocalWrite: () => void;
}

const Ctx = createContext<SyncCtx | undefined>(undefined);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [connected, setConnected] = useState(true);
  const serverRevision = useRef(0);
  const lastLocalWrite = useRef(0);

  const markLocalWrite = useCallback(() => {
    lastLocalWrite.current = Date.now();
  }, []);

  useEffect(() => {
    setLocalWriteMarker(markLocalWrite);
    return () => setLocalWriteMarker(null);
  }, [markLocalWrite]);

  useEffect(() => {
    if (!user || !getAuthToken()) {
      serverRevision.current = 0;
      return;
    }

    let cancelled = false;

    const poll = async () => {
      if (document.hidden || cancelled || !getAuthToken()) return;
      try {
        const res = await apiGet<{ revision: number }>("sync.php");
        setConnected(true);
        setLastSyncedAt(new Date());
        const prev = serverRevision.current;
        serverRevision.current = res.revision;
        if (prev !== 0 && res.revision !== prev) {
          const ownChange = Date.now() - lastLocalWrite.current < 2500;
          setRevision((r) => r + 1);
          if (!ownChange) {
            toast.info("Workspace updated", {
              description: "New changes from another user were loaded.",
              duration: 2500,
            });
          }
        }
      } catch {
        if (!cancelled) setConnected(false);
      }
    };

    poll();
    const id = window.setInterval(poll, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user]);

  return (
    <Ctx.Provider value={{ revision, lastSyncedAt, connected, markLocalWrite }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSync() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSync must be inside SyncProvider");
  return c;
}

/** Re-run load when another PC changes data (debounced). */
export function useSyncReload(loadFn: () => void | Promise<void>, deps: unknown[] = []) {
  const { revision } = useSync();
  const fnRef = useRef(loadFn);
  fnRef.current = loadFn;
  const skipFirst = useRef(true);

  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      void fnRef.current();
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, ...deps]);
}
