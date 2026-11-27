import { queryState } from '@evolu/svelte';
import { createContext } from 'svelte';
import { periodOf, toDateString, yearOf, type DateString, type Period } from './domain/dates';
import { computeStats, type Stats } from './domain/stats';
import { prognosisOf, type Prognosis } from './domain/prognosis';
import {
  addSession,
  deleteSession,
  restDaysQuery,
  saveSettings,
  sessionsQuery,
  setRestDay,
  settingsQuery,
  toSettings,
  updateSession,
  type App,
  type AppEvolu,
  type SessionRow,
  type Settings,
} from './evolu';

/** Everything the screens need: live data from Evolu, the stats derived from it, and the actions. */
export class PushupStore {
  readonly app: App;
  readonly evolu: AppEvolu;

  today = $state<DateString>(toDateString());

  readonly sessions: SessionRow[];
  readonly restDates: DateString[];
  readonly settings: Settings;
  readonly period: Period;
  readonly stats: Stats;
  readonly prognosis: Prognosis;

  /** Settles when the first load of every query has ended. Follows each query's current load. */
  readonly loaded: Promise<unknown>;

  constructor(app: App, evolu: AppEvolu) {
    this.app = app;
    this.evolu = evolu;
    const sessions = queryState(evolu, () => sessionsQuery);
    const restDays = queryState(evolu, () => restDaysQuery);
    const settings = queryState(evolu, () => settingsQuery);
    this.loaded = $derived(Promise.all([sessions.loaded, restDays.loaded, settings.loaded]));

    this.sessions = $derived(sessions.rows as SessionRow[]);
    this.restDates = $derived(restDays.rows.map((row) => row.date as DateString));
    this.settings = $derived(toSettings(settings.rows[0], yearOf(this.today)));
    this.period = $derived(periodOf(this.settings));
    this.stats = $derived(
      computeStats({
        sessions: this.sessions,
        settings: this.settings,
        restDates: this.restDates,
        today: this.today,
      }),
    );
    this.prognosis = $derived(prognosisOf(this.stats));

    // The date rolls over at midnight, and phones may sleep through it.
    $effect(() => {
      const refresh = () => {
        const now = toDateString();
        if (now !== this.today) this.today = now;
      };
      const timer = setInterval(refresh, 30_000);
      document.addEventListener('visibilitychange', refresh);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
      };
    });
  }

  isRestDate = (date: DateString): boolean => this.restDates.includes(date);

  add = (date: DateString, count: number): SessionRow['id'] => addSession(this.evolu, date, count);

  update = (session: SessionRow, changes: { date: DateString; count: number }): void =>
    updateSession(this.evolu, session.id, changes);

  remove = (session: Pick<SessionRow, 'id'>): void => deleteSession(this.evolu, session.id);

  setRest = (date: DateString, isRest: boolean): void => setRestDay(this.evolu, date, isRest);

  saveSettings = (settings: Settings): void => saveSettings(this.evolu, settings);
}

export const [getStore, setStore] = createContext<PushupStore>();
