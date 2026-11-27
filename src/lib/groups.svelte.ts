import { ownerSyncStatusState, queryState } from '@evolu/svelte';
import type { OwnerId, SharedOwner } from '@evolu/common';
import { syncStateToOwnerSyncStatus } from '@evolu/common/local-first';
import { createContext } from 'svelte';
import type { DateString } from './domain/dates';
import {
  diffPublished,
  rankMembers,
  type DayInput,
  type MemberInput,
  type Standing,
  type Window,
} from './domain/leaderboard';
import {
  groupDaysQuery,
  groupInfosQuery,
  groupMembersQuery,
  groupsQuery,
  profileQuery,
  removeGroup,
  removeGroupDay,
  removeGroupMember,
  saveGroup,
  saveGroupDay,
  saveGroupInfo,
  saveGroupMember,
  saveProfileName,
  syncState,
  type AppEvolu,
  type GroupRow,
} from './evolu';
import { createGroupCode, groupOwnerFromCode, memberIdOf } from './groups';
import type { PushupStore } from './store.svelte';

/** Quick taps add up to one write per group instead of one per tap. */
const PUBLISH_DELAY_MS = 3000;

/** How long a reset waits for the groups to hear that you left. */
const RETRACT_TIMEOUT_MS = 8000;

export interface Group {
  id: GroupRow['id'];
  ownerId: OwnerId;
  owner: SharedOwner;
  code: string;
  /** Null until the group's name has synced to this device. */
  name: string | null;
}

interface Published {
  name: string | null;
  days: Map<DateString, number>;
}

const groupBy = <T extends { ownerId: OwnerId }>(rows: readonly T[]): Map<OwnerId, T[]> => {
  const byOwner = new Map<OwnerId, T[]>();
  for (const row of rows) {
    const list = byOwner.get(row.ownerId) ?? [];
    list.push(row);
    byOwner.set(row.ownerId, list);
  }
  return byOwner;
};

/**
 * Groups of friends that compare their pushups. A group is a shared Evolu owner:
 * everyone who has its key reads and writes it, and each member publishes their
 * own daily totals into it.
 */
export class GroupsStore {
  readonly evolu: AppEvolu;
  readonly pushups: PushupStore;
  readonly memberId: OwnerId;

  /** Your display name, or null until you pick one. */
  readonly profileName: string | null;
  readonly groups: Group[];
  readonly loaded: Promise<unknown>;

  /** Your daily totals, which are what you publish. */
  private readonly dailyTotals: Map<DateString, number>;
  private readonly owners: {
    id: GroupRow['id'];
    ownerId: OwnerId;
    owner: SharedOwner;
    code: string;
  }[];
  private readonly names: Map<OwnerId, string>;
  private readonly membersByOwner: Map<OwnerId, MemberInput[]>;
  private readonly daysByOwner: Map<OwnerId, DayInput[]>;
  private readonly published: Map<OwnerId, Published>;

  private ready = $state(false);
  private retracted = $state(false);

  constructor(evolu: AppEvolu, pushups: PushupStore) {
    this.evolu = evolu;
    this.pushups = pushups;
    this.memberId = memberIdOf(evolu);

    const profile = queryState(evolu, () => profileQuery);
    const groupRows = queryState(evolu, () => groupsQuery);
    const infos = queryState(evolu, () => groupInfosQuery);
    const members = queryState(evolu, () => groupMembersQuery);
    const days = queryState(evolu, () => groupDaysQuery);
    const sync = ownerSyncStatusState(evolu, syncState);

    this.loaded = $derived(
      Promise.all([
        pushups.loaded,
        profile.loaded,
        groupRows.loaded,
        infos.loaded,
        members.loaded,
        days.loaded,
      ]),
    );

    this.profileName = $derived(profile.rows[0]?.name ?? null);
    this.dailyTotals = $derived.by(() => {
      const totals = new Map<DateString, number>();
      for (const session of pushups.sessions) {
        totals.set(session.date, (totals.get(session.date) ?? 0) + session.count);
      }
      return totals;
    });

    this.owners = $derived(
      groupRows.rows.flatMap((row) => {
        const owner = groupOwnerFromCode(row.code);
        return owner ? [{ id: row.id, ownerId: owner.id, owner, code: row.code }] : [];
      }),
    );
    this.names = $derived(new Map(infos.rows.map((row) => [row.ownerId, row.name])));
    this.groups = $derived(
      this.owners.map((entry) => ({ ...entry, name: this.names.get(entry.ownerId) ?? null })),
    );

    this.membersByOwner = $derived(
      groupBy(
        members.rows.map((row) => ({
          ownerId: row.ownerId,
          memberId: row.memberId,
          name: row.name,
        })),
      ),
    );
    this.daysByOwner = $derived(
      groupBy(
        days.rows.map((row) => ({
          ownerId: row.ownerId,
          memberId: row.memberId,
          date: row.date,
          count: row.count,
        })),
      ),
    );
    this.published = $derived.by(() => {
      const mine = new Map<OwnerId, Published>();
      const entry = (ownerId: OwnerId) => {
        const found = mine.get(ownerId) ?? { name: null, days: new Map<DateString, number>() };
        mine.set(ownerId, found);
        return found;
      };
      for (const member of members.rows) {
        if (member.memberId === this.memberId) entry(member.ownerId).name = member.name;
      }
      for (const day of days.rows) {
        if (day.memberId === this.memberId) entry(day.ownerId).days.set(day.date, day.count);
      }
      return mine;
    });

    $effect(() => {
      this.loaded.then(
        () => (this.ready = true),
        () => {},
      );
    });

    // Sync every group of this account. A group removed here, or on another device, is deleted locally.
    const known = new Map<OwnerId, SharedOwner>();
    $effect(() => {
      const current = new Set(this.owners.map((entry) => entry.ownerId));
      for (const [ownerId, owner] of known) {
        if (current.has(ownerId)) continue;
        known.delete(ownerId);
        void evolu.deleteOwner(owner).then((result) => {
          if (!result.ok) console.error('Deleting a group failed:', result.error);
        });
      }
      for (const entry of this.owners) known.set(entry.ownerId, entry.owner);

      const unuse = this.owners.map((entry) => evolu.useOwner(entry.owner));
      return () => {
        for (const stop of unuse) stop();
      };
    });

    // Keep what this member published in step with the local pushups.
    $effect(() => {
      const name = this.profileName;
      const totals = this.dailyTotals;
      const published = this.published;
      const owners = this.owners;
      // While syncing, the local data may still be arriving, and its absence would read as deletions.
      if (
        !this.ready ||
        this.retracted ||
        sync.status.type === 'Syncing' ||
        name === null ||
        owners.length === 0
      )
        return;

      const timer = setTimeout(() => {
        for (const { owner, ownerId } of owners) {
          const already = published.get(ownerId);
          if (already?.name !== name) saveGroupMember(evolu, owner, this.memberId, name);
          const { upsert, remove } = diffPublished(totals, already?.days ?? new Map());
          for (const day of upsert) saveGroupDay(evolu, owner, this.memberId, day.date, day.count);
          for (const date of remove) removeGroupDay(evolu, owner, this.memberId, date);
        }
      }, PUBLISH_DELAY_MS);
      return () => clearTimeout(timer);
    });
  }

  group = (ownerId: string): Group | undefined =>
    this.groups.find((group) => group.ownerId === ownerId);

  /** The name a group has once it has synced to this device. */
  nameOf = (ownerId: OwnerId): string | null => this.names.get(ownerId) ?? null;

  standings = (ownerId: OwnerId, window: Window): Standing[] =>
    rankMembers({
      members: this.membersByOwner.get(ownerId) ?? [],
      days: this.daysByOwner.get(ownerId) ?? [],
      window,
      today: this.pushups.today,
    });

  setName = (name: string): void => saveProfileName(this.evolu, name.trim());

  /** Starts a group and returns its id. */
  create = (name: string): OwnerId => {
    const code = createGroupCode();
    const owner = groupOwnerFromCode(code)!;
    saveGroupInfo(this.evolu, owner, name.trim());
    saveGroup(this.evolu, owner, code);
    return owner.id;
  };

  /** Joins the group an invite's key opens and returns its id, or null when the key is not valid. */
  join = (code: string): OwnerId | null => {
    const owner = groupOwnerFromCode(code);
    if (!owner) return null;
    saveGroup(this.evolu, owner, code.trim());
    return owner.id;
  };

  leave = (group: Pick<Group, 'owner'>): void => removeGroup(this.evolu, group.owner);

  /** False when a group can't sync right now, so leaving it wouldn't reach the other members. */
  canReachGroups = (): boolean =>
    this.owners.every(({ ownerId }) => {
      const { type } = syncStateToOwnerSyncStatus(syncState.get(), this.evolu.name, ownerId);
      return type !== 'Disconnected' && type !== 'Error';
    });

  /**
   * Takes your name and pushups out of every group and waits a moment for that to
   * sync, so a reset doesn't leave a ghost of you behind. Stops publishing for good.
   */
  retractAll = async (): Promise<void> => {
    this.retracted = true;
    const ownerIds: OwnerId[] = [];
    for (const { owner, ownerId } of this.owners) {
      for (const date of this.published.get(ownerId)?.days.keys() ?? []) {
        removeGroupDay(this.evolu, owner, this.memberId, date);
      }
      removeGroupMember(this.evolu, owner, this.memberId);
      this.evolu.requestSync(ownerId);
      ownerIds.push(ownerId);
    }
    await this.waitForSync(ownerIds);
  };

  /** Resolves once none of the owners is syncing. Gives up after a while, such as when offline. */
  private waitForSync = (ownerIds: readonly OwnerId[]): Promise<void> => {
    if (ownerIds.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      let armed = false;
      const idle = () =>
        ownerIds.every(
          (ownerId) =>
            syncStateToOwnerSyncStatus(syncState.get(), this.evolu.name, ownerId).type !==
            'Syncing',
        );
      const finish = () => {
        stop();
        clearTimeout(timeout);
        resolve();
      };
      const check = () => {
        if (armed && idle()) finish();
      };
      const stop = syncState.subscribe(check);
      const timeout = setTimeout(finish, RETRACT_TIMEOUT_MS);
      // Give the sync a moment to start, or an owner that was idle before reads as done.
      setTimeout(() => {
        armed = true;
        check();
      }, 600);
    });
  };
}

export const [getGroups, setGroups] = createContext<GroupsStore>();
