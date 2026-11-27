import {
	AppName,
	between,
	createIdFromString,
	createQueryBuilder,
	createEvoluApp,
	id,
	Int,
	MnemonicFromString,
	mnemonicToOwnerSecret,
	nullOr,
	NonEmptyTrimmedString100,
	regex,
	String as EvoluString,
	sqliteFalse,
	sqliteTrue,
	type AppOwnerEvolu,
	type EvoluApp,
	type EvoluError,
	WebSocketUrl,
	type KyselyNotNull
} from '@evolu/common';
import { evoluSvelteDeps } from '@evolu/svelte';
import { createRun } from '@evolu/web';
import { DEFAULT_GOAL } from './domain/stats';
import type { DateString } from './domain/dates';

export const SessionId = /*#__PURE__*/ id('Session');
export const RestDayId = /*#__PURE__*/ id('RestDay');
export const SettingsId = /*#__PURE__*/ id('Settings');

const DateText = /*#__PURE__*/ regex('DateText', /^\d{4}-\d{2}-\d{2}$/u)(EvoluString);
export const PushupCount = /*#__PURE__*/ between(1, 5000)(Int);
const YearInt = /*#__PURE__*/ between(2000, 2100)(Int);
const GoalInt = /*#__PURE__*/ between(1, 1_000_000)(Int);
const WeekdayMask = /*#__PURE__*/ between(0, 127)(Int);

const Schema = {
	session: {
		id: SessionId,
		date: DateText,
		count: PushupCount
	},
	restDay: {
		id: RestDayId,
		date: DateText
	},
	settings: {
		id: SettingsId,
		year: YearInt,
		// First day of a custom period. Empty means the calendar `year`.
		startDate: nullOr(DateText),
		goal: GoalInt,
		// Bit n is set when weekday n (0 = Sunday) is a rest day.
		restWeekdays: WeekdayMask
	}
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
		.orderBy('createdAt', 'desc')
);
export type SessionRow = typeof sessionsQuery.Row;

export const restDaysQuery = /*#__PURE__*/ createQuery((db) =>
	db
		.selectFrom('restDay')
		.select(['id', 'date'])
		.where('isDeleted', 'is not', sqliteTrue)
		.where('date', 'is not', null)
		.$narrowType<{ date: KyselyNotNull }>()
		.orderBy('date')
);
export type RestDayRow = typeof restDaysQuery.Row;

export const settingsQuery = /*#__PURE__*/ createQuery((db) =>
	db
		.selectFrom('settings')
		.select(['id', 'year', 'startDate', 'goal', 'restWeekdays'])
		.where('isDeleted', 'is not', sqliteTrue)
		.orderBy('updatedAt', 'desc')
		.orderBy('createdAt', 'desc')
		.limit(1)
);
export type SettingsRow = typeof settingsQuery.Row;

export const run = /*#__PURE__*/ createRun(evoluSvelteDeps);

export const evoluError = run.deps.evoluError;
export const syncState = run.deps.syncState;

// Without a relay of your own, Evolu syncs through its free testing relay, which may delete data.
// Set VITE_RELAY_URL (e.g. wss://relay.example.com) to sync through your own.
const relayUrl: string | undefined = import.meta.env.VITE_RELAY_URL;

// oxlint-disable-next-line evolu/require-pure-annotation -- Creates the application singleton.
export const appPromise = run.orThrow(
	createEvoluApp(Schema, {
		appName: AppName.orThrow('pushups'),
		// No prompt at start. The device database key is public, which is fine for
		// pushup counts; the mnemonic is what actually protects synced data.
		auth: { type: 'InstantStart' },
		createFirstAppOwner: true,
		...(relayUrl
			? { transports: [{ type: 'WebSocket' as const, url: WebSocketUrl.orThrow(relayUrl) }] }
			: {}),
		indexes: (create) => [create('sessionDate').on('session').column('date')]
	})
);

appPromise.catch((error: unknown) => {
	console.error('The app failed to start:', error);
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
	restWeekdays: maskToWeekdays(row?.restWeekdays ?? 0)
});

export const saveSettings = (evolu: AppEvolu, settings: Settings): void => {
	evolu.upsert('settings', {
		id: settingsId,
		year: YearInt.orThrow(settings.year),
		startDate: settings.startDate === null ? null : DateText.orThrow(settings.startDate),
		goal: GoalInt.orThrow(settings.goal),
		restWeekdays: WeekdayMask.orThrow(weekdaysToMask(settings.restWeekdays))
	});
};

export const addSession = (evolu: AppEvolu, date: DateString, count: number): SessionRow['id'] =>
	evolu.insert('session', {
		date: DateText.orThrow(date),
		count: PushupCount.orThrow(count)
	}).id;

export const updateSession = (
	evolu: AppEvolu,
	sessionId: SessionRow['id'],
	changes: { date: DateString; count: number }
): void => {
	evolu.update('session', {
		id: sessionId,
		date: DateText.orThrow(changes.date),
		count: PushupCount.orThrow(changes.count)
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
		isDeleted: isRest ? sqliteFalse : sqliteTrue
	});
};

/**
 * Restores the data of another device from its mnemonic. Evolu opens the
 * account and syncs its data from the relay.
 */
export const restoreAccount = async (
	app: App,
	mnemonicText: string
): Promise<{ ok: true } | { ok: false; message: string }> => {
	const mnemonic = MnemonicFromString.fromUnknown(mnemonicText.trim().replace(/\s+/g, ' '));
	if (!mnemonic.ok) return { ok: false, message: MnemonicFromString.formatError(mnemonic.error) };
	const name = NonEmptyTrimmedString100.orThrow('Restored account');
	const added = await app.add(mnemonicToOwnerSecret(mnemonic.value), name);
	return added.ok ? { ok: true } : { ok: false, message: 'Restoring failed. Try again.' };
};
