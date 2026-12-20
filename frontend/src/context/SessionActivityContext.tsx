import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CreateEventResult, DeliveryStatus, Project } from "@/types/api";

/**
 * SCOPE NOTE
 *
 * Server-side delivery history now comes from the real read API
 * (GET /relayforge/projects/:id/deliveries, /deliveries/:id and
 * /deliveries/:id/attempts) — see `@/api/deliveries`. This context is NOT that.
 *
 * It only keeps a *session-local* log of the events this tab submitted, which
 * is what the event tester and the Dashboard's "This session" card show. It is
 * labelled as local in the UI and is never presented as server history.
 * Payload contents are not persisted — only the key names — to avoid keeping
 * customer data in storage.
 */

export interface SessionDeliveryRecord {
  deliveryId: string;
  eventId: string;
  eventName: string;
  projectId: string;
  projectName: string;
  status: DeliveryStatus;
  attemptCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionEventRecord {
  eventId: string;
  projectId: string;
  projectName: string;
  eventName: string;
  createdAt: string;
  payloadKeys: string[];
  deliveries: SessionDeliveryRecord[];
}

const STORAGE_KEY = "relayforge.sessionActivity.v1";
const MAX_EVENTS = 50;

interface SessionActivityContextValue {
  events: SessionEventRecord[];
  deliveries: SessionDeliveryRecord[];
  record: (result: CreateEventResult, project: Project) => void;
  clear: () => void;
}

const SessionActivityContext = createContext<SessionActivityContextValue | null>(null);

function loadStored(): SessionEventRecord[] {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionEventRecord[]) : [];
  } catch {
    return [];
  }
}

function persist(events: SessionEventRecord[]): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    /* storage full or unavailable — the in-memory list still works */
  }
}

export function SessionActivityProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<SessionEventRecord[]>(loadStored);

  useEffect(() => {
    persist(events);
  }, [events]);

  const record = useCallback((result: CreateEventResult, project: Project) => {
    const recordEntry: SessionEventRecord = {
      eventId: result.event.id,
      projectId: result.event.project_id,
      projectName: project.name,
      eventName: result.event.event_name,
      createdAt: result.event.created_at,
      payloadKeys: Object.keys(result.event.payload ?? {}),
      deliveries: result.deliveries.map((delivery) => ({
        deliveryId: delivery.id,
        eventId: delivery.event_id,
        eventName: result.event.event_name,
        projectId: project.id,
        projectName: project.name,
        status: delivery.status,
        attemptCount: delivery.attempt_count,
        createdAt: delivery.created_at,
        updatedAt: delivery.updated_at,
      })),
    };
    setEvents((current) => [recordEntry, ...current].slice(0, MAX_EVENTS));
  }, []);

  const clear = useCallback(() => setEvents([]), []);

  const deliveries = useMemo(
    () => events.flatMap((event) => event.deliveries),
    [events],
  );

  const value = useMemo<SessionActivityContextValue>(
    () => ({ events, deliveries, record, clear }),
    [events, deliveries, record, clear],
  );

  return (
    <SessionActivityContext.Provider value={value}>{children}</SessionActivityContext.Provider>
  );
}

export function useSessionActivity(): SessionActivityContextValue {
  const context = useContext(SessionActivityContext);
  if (!context) {
    throw new Error("useSessionActivity must be used inside <SessionActivityProvider>");
  }
  return context;
}
