// Favoritos y Seguir viendo de cada perfil, guardados en el dispositivo (specs/004-mytv-profiles/data-model.md
// §2 y §3). Un registro por elemento: quitar algo no lo borra, lo deja con `data: null` (research D-11).
import { serverNow } from './account-store';
import type { ListName, SyncChange, SyncEntry } from './account-types';
import { getJson, keysWithPrefix, remove, removeByPrefix, setJson } from './storage';

export interface ListEntry {
  list: ListName;
  key: string;
  data: object | null;
  changedAt: number;
  /** Falta enviarlo al servicio. */
  pending?: true;
}

const PREFIX = 'lists.';

function load(profileId: string): ListEntry[] {
  return getJson<ListEntry[]>(PREFIX + profileId, []);
}
function save(profileId: string, entries: ListEntry[]): void {
  setJson(PREFIX + profileId, entries);
}

function indexOf(entries: ListEntry[], list: ListName, key: string): number {
  for (let i = 0; i < entries.length; i++) if (entries[i].key === key && entries[i].list === list) return i;
  return -1;
}

// ---------- avisos ----------

function createListeners() {
  const listeners: Array<() => void> = [];
  return {
    add(cb: () => void): () => void {
      listeners.push(cb);
      return () => {
        const i = listeners.indexOf(cb);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    notify: () => listeners.slice().forEach((l) => l()),
  };
}
const local = createListeners();
const remote = createListeners();

/** Avisa de cada cambio hecho en este dispositivo. Devuelve la baja. */
export const onLocalChange = local.add;
/** Avisa cuando lo recibido del servicio ha cambiado las listas. Devuelve la baja. */
export const onRemoteChange = remote.add;

// ---------- lectura y cambios ----------

/** Elementos de una lista, sin los quitados. */
export function getEntries(profileId: string, list: ListName): ListEntry[] {
  return load(profileId).filter((e) => e.list === list && e.data !== null);
}

/** Cambia un elemento, o lo quita con `data: null`. La fecha es siempre posterior a su versión anterior. */
export function setEntry(profileId: string, list: ListName, key: string, data: object | null, now = serverNow()): void {
  const entries = load(profileId);
  const i = indexOf(entries, list, key);
  const changedAt = i >= 0 ? Math.max(now, entries[i].changedAt + 1) : now;
  if (i >= 0) entries.splice(i, 1);
  entries.push({ list, key, data, changedAt, pending: true });
  save(profileId, entries);
  local.notify();
}

// ---------- sincronización ----------

/** Cambios sin enviar de todos los perfiles. */
export function pendingChanges(): SyncChange[] {
  const out: SyncChange[] = [];
  keysWithPrefix(PREFIX).forEach((storageKey) => {
    const profile = storageKey.slice(PREFIX.length);
    load(profile).forEach((e) => {
      if (e.pending) out.push({ profile, list: e.list, key: e.key, data: e.data, changedAt: e.changedAt });
    });
  });
  return out;
}

function byProfile<T extends SyncEntry>(entries: T[]): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  entries.forEach((e) => (out[e.profile] = out[e.profile] || []).push(e));
  return out;
}

function toLocal(e: SyncEntry): ListEntry {
  return { list: e.list, key: e.key, data: e.data, changedAt: e.changedAt };
}

/**
 * El servicio ha contestado a `sent`. Lo que no ha cambiado aquí desde el envío deja de estar pendiente y
 * adopta la versión que devuelve el servicio, aunque sea anterior: puede haber recortado una fecha futura.
 */
export function confirmSent(sent: SyncChange[], received: SyncEntry[]): void {
  const sentBy = byProfile(sent);
  const receivedBy = byProfile(received);
  let changed = false;
  Object.keys(sentBy).forEach((profile) => {
    const entries = load(profile);
    const answers = (receivedBy[profile] || []).map(toLocal);
    sentBy[profile].forEach((s) => {
      const i = indexOf(entries, s.list, s.key);
      if (i < 0 || entries[i].changedAt !== s.changedAt) return;
      const a = indexOf(answers, s.list, s.key);
      const next = a >= 0 ? answers[a] : toLocal({ ...entries[i], profile });
      if (next.changedAt !== entries[i].changedAt) changed = true;
      entries[i] = next;
    });
    save(profile, entries);
  });
  if (changed) remote.notify();
}

/** Mezcla lo recibido: gana el cambio más reciente y, con la misma fecha, el que ya estaba. */
export function merge(received: SyncEntry[]): void {
  const groups = byProfile(received);
  let changed = false;
  Object.keys(groups).forEach((profile) => {
    const entries = load(profile);
    let dirty = false;
    groups[profile].forEach((r) => {
      const i = indexOf(entries, r.list, r.key);
      if (i >= 0 && r.changedAt <= entries[i].changedAt) return;
      if (i >= 0) entries[i] = toLocal(r);
      else entries.push(toLocal(r));
      dirty = true;
    });
    if (!dirty) return;
    save(profile, entries);
    changed = true;
  });
  if (changed) remote.notify();
}

/** Las listas pasan a ser las de otra biblioteca: se sustituyen todas. */
export function replaceAll(received: SyncEntry[]): void {
  removeByPrefix(PREFIX);
  const groups = byProfile(received);
  Object.keys(groups).forEach((profile) => save(profile, groups[profile].map(toLocal)));
  remote.notify();
}

/** Borra las listas de los perfiles que ya no existen. */
export function keepProfiles(ids: string[]): void {
  keysWithPrefix(PREFIX).forEach((storageKey) => {
    if (ids.indexOf(storageKey.slice(PREFIX.length)) < 0) remove(storageKey);
  });
}
