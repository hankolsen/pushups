import {
  createOwnerSecret,
  createSharedOwner,
  deriveShardOwner,
  OwnerSecret,
  type OwnerId,
  type SharedOwner,
} from '@evolu/common';
import { run, type AppEvolu } from './evolu';

/** The secret as base64url: 43 characters, safe in a URL fragment. */
const encodeSecret = (secret: Uint8Array): string => {
  let binary = '';
  for (const byte of secret) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

const decodeSecret = (code: string): Uint8Array | null => {
  if (!/^[A-Za-z0-9_-]+$/u.test(code)) return null;
  try {
    const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
};

/** A fresh group key. Its holders can read and write the group, so it is the invite. */
export const createGroupCode = (): string => encodeSecret(createOwnerSecret(run.deps));

/** The group's shared owner, or null when `code` is not a group key. */
export const groupOwnerFromCode = (code: string): SharedOwner | null => {
  const bytes = decodeSecret(code.trim());
  if (!bytes) return null;
  const secret = OwnerSecret.fromUnknown(bytes);
  return secret.ok ? createSharedOwner(secret.value) : null;
};

/**
 * Who you are in every group, the same on all your devices. It is derived from the
 * account, so it names you without revealing the account's own id.
 */
export const memberIdOf = (evolu: AppEvolu): OwnerId =>
  deriveShardOwner(evolu.appOwner, ['pushups', 'member', 1]).id;

/** The link that joins a group. The key sits after `#`, so it never reaches the host that serves the app. */
export const inviteUrl = (code: string, joinPath: string): string =>
  `${location.origin}${joinPath}#${code}`;

/** The key from an invite link's fragment, with or without its leading `#`. */
export const codeFromHash = (hash: string): string => hash.replace(/^#/u, '');
