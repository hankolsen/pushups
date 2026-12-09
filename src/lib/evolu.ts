import {
  AppName,
  between,
  createIdFromString,
  createOwnerSecret,
  createQueryBuilder,
  createEvoluApp,
  id,
  Int,
  MnemonicFromString,
  mnemonicToOwnerSecret,
  nullOr,
  NonEmptyTrimmedString100,
  OwnerId,
  regex,
  String as EvoluString,
  sqliteFalse,
  sqliteTrue,
  type AppOwnerEvolu,
  type EvoluApp,
  type EvoluError,
  type SharedOwner,
  WebSocketUrl,
  type KyselyNotNull,
} from '@evolu/common';
import { evoluSvelteDeps } from '@evolu/svelte';
import { createRun } from '@evolu/web';
import { sqliteWasmUrl } from '@evolu/sqlite-wasm';
import { captureException } from '@sentry/svelte';
import { RELAY_URL } from '$app/env/public';
import { resolve } from '$app/paths';
import { DEFAULT_GOAL } from './domain/stats';
import { isSqliteWasmLoadFailure, startupFailureToError } from './evolu-errors';
import { registerServiceWorker } from './service-worker-registration';
import { prepareSqliteWasm, type SqliteWasmPreflightResult } from './sqlite-wasm-preflight';
import type { DateString } from './domain/dates';

export const SessionId = /*#__PURE__*/ id('Session');
export const RestDayId = /*#__PURE__*/ id('RestDay');
export const SettingsId = /*#__PURE__*/ id('Settings');
export const ProfileId = /*#__PURE__*/ id('Profile');
export const GroupId = /*#__PURE__*/ id('Group');
export const GroupInfoId = /*#__PURE__*/ id('GroupInfo');
export const GroupMemberId = /*#__PURE__*/ id('GroupMember');
export const GroupDayId = /*#__PURE__*/ id('GroupDay');

const DateText = /*#__PURE__*/ regex('DateText', /^\d{4}-\d{2}-\d{2}$/u)(EvoluString);
export const PushupCount = /*#__PURE__*/ between(1, 5000)(Int);
// A day's total, which can exceed a single session's limit.
const DayCount = /*#__PURE__*/ between(1, 1_000_000)(Int);
const YearInt = /*#__PURE__*/ between(2000, 2100)(Int);
const GoalInt = /*#__PURE__*/ between(1, 1_000_000)(Int);
const WeekdayMask = /*#__PURE__*/ between(0, 127)(Int);

const Schema = {
  session: {
    id: SessionId,
    date: DateText,
    count: PushupCount,
  },
  restDay: {
    id: RestDayId,
    date: DateText,
  },
  settings: {
    id: SettingsId,
    year: YearInt,
    // First day of a custom period. Empty means the calendar `year`.
    startDate: nullOr(DateText),
    goal: GoalInt,
    // Bit n is set when weekday n (0 = Sunday) is a rest day.
    restWeekdays: WeekdayMask,
  },
  // Your account: who you are in groups, and which groups you belong to.
  profile: {
    id: ProfileId,
    name: NonEmptyTrimmedString100,
  },
  group: {
    id: GroupId,
    // The shared owner's secret, URL-safe. Whoever has it can read and write the group.
    code: NonEmptyTrimmedString100,
  },
  // The tables below only hold rows of a group's shared owner (see `ownerId`).
  groupInfo: {
    id: GroupInfoId,
    name: NonEmptyTrimmedString100,
  },
  groupMember: {
    id: GroupMemberId,
    memberId: OwnerId,
    name: NonEmptyTrimmedString100,
  },
  groupDay: {
    id: GroupDayId,
    memberId: OwnerId,
    date: DateText,
    count: DayCount,
  },
};

export type App = EvoluApp<typeof Schema>;
export type AppEvolu = AppOwnerEvolu<typeof Schema>;

const createQuery = createQueryBuilder(Schema);

export const sessionsQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('session')
    .select(['id', 'date', 'count', 'createdAt'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('date', 'is not', null)
    .where('count', 'is not', null)
    .$narrowType<{ date: KyselyNotNull; count: KyselyNotNull }>()
    .orderBy('date', 'desc')
    .orderBy('createdAt', 'desc'),
);
export type SessionRow = typeof sessionsQuery.Row;

export const restDaysQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('restDay')
    .select(['id', 'date'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('date', 'is not', null)
    .$narrowType<{ date: KyselyNotNull }>()
    .orderBy('date'),
);
export type RestDayRow = typeof restDaysQuery.Row;

export const settingsQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('settings')
    .select(['id', 'year', 'startDate', 'goal', 'restWeekdays'])
    .where('isDeleted', 'is not', sqliteTrue)
    .orderBy('updatedAt', 'desc')
    .orderBy('createdAt', 'desc')
    .limit(1),
);
export type SettingsRow = typeof settingsQuery.Row;

export const profileQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('profile')
    .select(['id', 'name'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('name', 'is not', null)
    .$narrowType<{ name: KyselyNotNull }>()
    .orderBy('updatedAt', 'desc')
    .orderBy('createdAt', 'desc')
    .limit(1),
);

export const groupsQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('group')
    .select(['id', 'code'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('code', 'is not', null)
    .$narrowType<{ code: KyselyNotNull }>()
    .orderBy('createdAt'),
);
export type GroupRow = typeof groupsQuery.Row;

export const groupInfosQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('groupInfo')
    .select(['id', 'ownerId', 'name'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('name', 'is not', null)
    .$narrowType<{ name: KyselyNotNull }>(),
);

export const groupMembersQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('groupMember')
    .select(['id', 'ownerId', 'memberId', 'name'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('memberId', 'is not', null)
    .where('name', 'is not', null)
    .$narrowType<{ memberId: KyselyNotNull; name: KyselyNotNull }>(),
);

export const groupDaysQuery = /*#__PURE__*/ createQuery((db) =>
  db
    .selectFrom('groupDay')
    .select(['id', 'ownerId', 'memberId', 'date', 'count'])
    .where('isDeleted', 'is not', sqliteTrue)
    .where('memberId', 'is not', null)
    .where('date', 'is not', null)
    .where('count', 'is not', null)
    .$narrowType<{ memberId: KyselyNotNull; date: KyselyNotNull; count: KyselyNotNull }>(),
);

export const run = /*#__PURE__*/ createRun(evoluSvelteDeps);

export const evoluError = run.deps.evoluError;
export const syncState = run.deps.syncState;

// Without a relay of your own, Evolu syncs through its free testing relay, which may delete data.
// Set RELAY_URL (e.g. wss://relay.example.com) to sync through your own.

// Evolu's DbWorker fetches the SQLite wasm once and keeps a failed load until a reload,
// so make sure the service worker controls the page and has the wasm cached first.
let sqliteWasmPreflight: SqliteWasmPreflightResult | undefined;

const createApp = () =>
  createEvoluApp(Schema, {
    appName: AppName.orThrow('pushups'),
    // No prompt at start. The device database key is public, which is fine for
    // pushup counts; the mnemonic is what actually protects synced data.
    auth: { type: 'InstantStart' },
    createFirstAppOwner: true,
    ...(RELAY_URL
      ? {
          transports: [
            // `new URL` canonicalizes, e.g. adds the trailing slash a bare host needs.
            { type: 'WebSocket' as const, url: WebSocketUrl.orThrow(new URL(RELAY_URL).href) },
          ],
        }
      : {}),
    indexes: (create) => [create('sessionDate').on('session').column('date')],
  });

// oxlint-disable-next-line evolu/require-pure-annotation -- Creates the application singleton.
export const appPromise = prepareSqliteWasm({
  wasmUrl: sqliteWasmUrl,
  fetch: (url, init) => fetch(url, init),
  wait: (ms) => new Promise<void>((done) => setTimeout(done, ms)),
  registerServiceWorker: () => registerServiceWorker(`${resolve('/')}service-worker.js`),
  serviceWorker: typeof navigator === 'undefined' ? undefined : navigator.serviceWorker,
}).then((result) => {
  sqliteWasmPreflight = result;
  if (!result.ok) console.warn('The SQLite wasm could not be downloaded before start:', result);
  return run.orThrow(createApp());
});

appPromise.catch((error: unknown) => {
  console.error('The app failed to start:', error);
  // Report the failure inside Evolu's generic `getOrThrow` wrapper, with the original attached.
  captureException(startupFailureToError(error), {
    tags: {
      'evolu.startup_failure': isSqliteWasmLoadFailure(error) ? 'sqlite_wasm_load' : 'other',
    },
    extra: {
      original: error,
      online: typeof navigator === 'undefined' ? null : navigator.onLine,
      sqliteWasmPreflight,
    },
  });
});

export const evoluErrorToMessage = (error: EvoluError): string => {
  switch (error.type) {
    case 'OtherBuildRunningError':
      return 'Another version of this app is open in another tab. Close it to continue.';
    case 'UnsupportedDbVersionError':
      return 'Your data needs a newer version of this app. Close all its tabs and open it again.';
    case 'DatabaseHeldError':
      return "Another tab or window holds your data. Close the app's other tabs, then reload.";
    case 'UnknownError':
      return 'Something went wrong. Close all tabs of this app and open it again.';
  }
};

const settingsId = createIdFromString<'Settings'>('settings');
const profileId = createIdFromString<'Profile'>('profile');
const groupInfoId = createIdFromString<'GroupInfo'>('group-info');
const restDayId = (date: DateString) => createIdFromString<'RestDay'>(`rest-day:${date}`);

export const maskToWeekdays = (mask: number): number[] =>
  [0, 1, 2, 3, 4, 5, 6].filter((day) => (mask & (1 << day)) !== 0);

export const weekdaysToMask = (weekdays: readonly number[]): number =>
  weekdays.reduce((mask, day) => mask | (1 << day), 0);

export interface Settings {
  year: number;
  startDate: DateString | null;
  goal: number;
  restWeekdays: number[];
}

export const toSettings = (row: SettingsRow | undefined, currentYear: number): Settings => ({
  year: row?.year ?? currentYear,
  startDate: (row?.startDate as DateString | null | undefined) ?? null,
  goal: row?.goal ?? DEFAULT_GOAL,
  restWeekdays: maskToWeekdays(row?.restWeekdays ?? 0),
});

export const saveSettings = (evolu: AppEvolu, settings: Settings): void => {
  evolu.upsert('settings', {
    id: settingsId,
    year: YearInt.orThrow(settings.year),
    startDate: settings.startDate === null ? null : DateText.orThrow(settings.startDate),
    goal: GoalInt.orThrow(settings.goal),
    restWeekdays: WeekdayMask.orThrow(weekdaysToMask(settings.restWeekdays)),
  });
};

export const addSession = (evolu: AppEvolu, date: DateString, count: number): SessionRow['id'] =>
  evolu.insert('session', {
    date: DateText.orThrow(date),
    count: PushupCount.orThrow(count),
  }).id;

export const updateSession = (
  evolu: AppEvolu,
  sessionId: SessionRow['id'],
  changes: { date: DateString; count: number },
): void => {
  evolu.update('session', {
    id: sessionId,
    date: DateText.orThrow(changes.date),
    count: PushupCount.orThrow(changes.count),
  });
};

export const deleteSession = (evolu: AppEvolu, sessionId: SessionRow['id']): void => {
  evolu.update('session', { id: sessionId, isDeleted: sqliteTrue });
};

/** One row per date, so toggling a rest day on two devices can't create duplicates. */
export const setRestDay = (evolu: AppEvolu, date: DateString, isRest: boolean): void => {
  evolu.upsert('restDay', {
    id: restDayId(date),
    date: DateText.orThrow(date),
    isDeleted: isRest ? sqliteFalse : sqliteTrue,
  });
};

export const saveProfileName = (evolu: AppEvolu, name: string): void => {
  evolu.upsert('profile', { id: profileId, name: NonEmptyTrimmedString100.orThrow(name) });
};

/** One row per group, so joining twice, or on two devices, can't list it twice. */
export const saveGroup = (evolu: AppEvolu, owner: SharedOwner, code: string): void => {
  evolu.upsert('group', {
    id: createIdFromString<'Group'>(`group:${owner.id}`),
    code: NonEmptyTrimmedString100.orThrow(code),
    isDeleted: sqliteFalse,
  });
};

export const removeGroup = (evolu: AppEvolu, owner: SharedOwner): void => {
  evolu.update('group', {
    id: createIdFromString<'Group'>(`group:${owner.id}`),
    isDeleted: sqliteTrue,
  });
};

export const saveGroupInfo = (evolu: AppEvolu, owner: SharedOwner, name: string): void => {
  evolu.upsert(
    'groupInfo',
    { id: groupInfoId, name: NonEmptyTrimmedString100.orThrow(name) },
    { owner },
  );
};

export const saveGroupMember = (
  evolu: AppEvolu,
  owner: SharedOwner,
  memberId: OwnerId,
  name: string,
): void => {
  evolu.upsert(
    'groupMember',
    {
      id: createIdFromString<'GroupMember'>(`member:${memberId}`),
      memberId,
      name: NonEmptyTrimmedString100.orThrow(name),
    },
    { owner },
  );
};

export const removeGroupMember = (evolu: AppEvolu, owner: SharedOwner, memberId: OwnerId): void => {
  evolu.update(
    'groupMember',
    { id: createIdFromString<'GroupMember'>(`member:${memberId}`), isDeleted: sqliteTrue },
    { owner },
  );
};

const groupDayId = (memberId: OwnerId, date: DateString) =>
  createIdFromString<'GroupDay'>(`day:${memberId}:${date}`);

/** One row per member and date, so two devices of one member can't duplicate a day. */
export const saveGroupDay = (
  evolu: AppEvolu,
  owner: SharedOwner,
  memberId: OwnerId,
  date: DateString,
  count: number,
): void => {
  evolu.upsert(
    'groupDay',
    {
      id: groupDayId(memberId, date),
      memberId,
      date: DateText.orThrow(date),
      count: DayCount.orThrow(count),
      isDeleted: sqliteFalse,
    },
    { owner },
  );
};

export const removeGroupDay = (
  evolu: AppEvolu,
  owner: SharedOwner,
  memberId: OwnerId,
  date: DateString,
): void => {
  evolu.update('groupDay', { id: groupDayId(memberId, date), isDeleted: sqliteTrue }, { owner });
};

/**
 * Restores the data of another device from its mnemonic. Evolu opens the
 * account and syncs its data from the relay.
 */
export const restoreAccount = async (
  app: App,
  mnemonicText: string,
): Promise<{ ok: true } | { ok: false; message: string }> => {
  const mnemonic = MnemonicFromString.fromUnknown(mnemonicText.trim().replace(/\s+/g, ' '));
  if (!mnemonic.ok) return { ok: false, message: MnemonicFromString.formatError(mnemonic.error) };
  const name = NonEmptyTrimmedString100.orThrow('Restored account');
  const added = await app.add(mnemonicToOwnerSecret(mnemonic.value), name);
  return added.ok ? { ok: true } : { ok: false, message: 'Restoring failed. Try again.' };
};

/**
 * Erases everything on this device and starts over with a new account. It adds the
 * new account first and removes the old ones after, so a failure in between leaves
 * an account rather than none. Copies on relays stay, but only the old recovery
 * phrases can reach them.
 */
export const resetAllData = async (
  app: App,
): Promise<{ ok: true } | { ok: false; message: string }> => {
  const old = app.appOwners.get().map((owner) => owner.id);
  const added = await app.add(
    createOwnerSecret(run.deps),
    NonEmptyTrimmedString100.orThrow('My pushups'),
  );
  if (!added.ok) return { ok: false, message: 'Resetting failed. Nothing was erased. Try again.' };
  for (const ownerId of old) {
    const removed = await app.remove(ownerId);
    if (!removed.ok) {
      return {
        ok: false,
        message: 'A new account is open, but erasing an old one failed. Reset again to finish.',
      };
    }
  }
  return { ok: true };
};
