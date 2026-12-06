import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  api,
  errorMessage,
  type Appointment,
  type Billing,
  type ClinicSettings,
  type ExerciseTemplate,
  type Patient,
  type Room,
  type Therapist,
  type TherapySession,
  type TreatmentPlan,
  type WaitlistEntry,
} from "../services/api";

/** Everything the screens show. The clinic is small, so the app loads all records once
 * and reloads the affected resources after each change. */
export interface ClinicData {
  patients: Patient[];
  therapists: Therapist[];
  plans: TreatmentPlan[];
  appointments: Appointment[];
  sessions: TherapySession[];
  billings: Billing[];
  rooms: Room[];
  waitlist: WaitlistEntry[];
  templates: ExerciseTemplate[];
  settings: ClinicSettings | null;
}

type Resource = keyof ClinicData;

const SOURCES: Record<Resource, { path: string; key?: string }> = {
  patients: { path: "/patients", key: "patients" },
  therapists: { path: "/physiotherapists", key: "physiotherapists" },
  plans: { path: "/treatment_plans", key: "treatment_plans" },
  appointments: { path: "/appointments", key: "appointments" },
  sessions: { path: "/therapy_sessions", key: "therapy_sessions" },
  billings: { path: "/billings", key: "billings" },
  rooms: { path: "/rooms", key: "rooms" },
  waitlist: { path: "/waitlist", key: "waitlist" },
  templates: { path: "/exercise_templates", key: "exercise_templates" },
  settings: { path: "/settings" },
};

const EMPTY: ClinicData = {
  patients: [],
  therapists: [],
  plans: [],
  appointments: [],
  sessions: [],
  billings: [],
  rooms: [],
  waitlist: [],
  templates: [],
  settings: null,
};

interface DataContextValue extends ClinicData {
  loading: boolean;
  error: string;
  /** Reload some resources (all of them if none is given). */
  reload: (...resources: Resource[]) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

async function fetchResource(resource: Resource) {
  const { path, key } = SOURCES[resource];
  const body = await api.get<Record<string, unknown>>(path);
  return key ? body[key] : body;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ClinicData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async (...resources: Resource[]) => {
    const wanted = resources.length ? resources : (Object.keys(SOURCES) as Resource[]);
    try {
      const values = await Promise.all(wanted.map(fetchResource));
      setData((current) => {
        const next = { ...current };
        wanted.forEach((resource, i) => {
          (next as Record<Resource, unknown>)[resource] = values[i];
        });
        return next;
      });
      setError("");
    } catch (caught) {
      setError(errorMessage(caught, "Could not reach the PhysioCare API."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(() => ({ ...data, loading, error, reload }), [data, loading, error, reload]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData must be used inside <DataProvider>");
  return value;
}
