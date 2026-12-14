// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { RETIRED_STORAGE_KEYS, STORAGE_KEYS } from '../config/defaults';
import { adoptLegacyStorage, legacyStorageKey } from './legacyStorage';
import { setStorageNamespace, storageKey, type StorageRole } from './storage';

/**
 * A browser that used the app while it was called Lit Orbit: what it kept
 * must come back under the names the app reads now.
 */

afterEach(() => {
  localStorage.clear();
  setStorageNamespace('');
});

describe('keys stored before the rename', () => {
  it('are the keys of today with the old name in front', () => {
    for (const role of Object.keys(STORAGE_KEYS) as StorageRole[]) {
      expect(STORAGE_KEYS[role].startsWith('litorbits.')).toBe(true);
    }
    expect(legacyStorageKey('courseName')).toBe('lit-orbit.courseName.v1');
  });

  it('move to the names read now, and the old ones go', () => {
    localStorage.setItem('lit-orbit.courseName.v1', '"CS1 with Copilot"');
    localStorage.setItem('lit-orbit.dataset.v2', '{"rows":[]}');
    adoptLegacyStorage();
    expect(localStorage.getItem(storageKey('courseName'))).toBe('"CS1 with Copilot"');
    expect(localStorage.getItem(storageKey('dataset'))).toBe('{"rows":[]}');
    expect(localStorage.getItem('lit-orbit.courseName.v1')).toBeNull();
    expect(localStorage.getItem('lit-orbit.dataset.v2')).toBeNull();
  });

  it('give way to a value already stored under the new name', () => {
    localStorage.setItem('lit-orbit.courseName.v1', '"older"');
    localStorage.setItem(storageKey('courseName'), '"newer"');
    adoptLegacyStorage();
    expect(localStorage.getItem(storageKey('courseName'))).toBe('"newer"');
    expect(localStorage.getItem('lit-orbit.courseName.v1')).toBeNull();
  });

  it('move within a published site’s namespace, and the light / dark choice outside it', () => {
    setStorageNamespace('site:/ai-map/:');
    localStorage.setItem('site:/ai-map/:lit-orbit.filters.v2', '{"Level":["CS1"]}');
    localStorage.setItem('lit-orbit.appearance.v1', 'dark');
    adoptLegacyStorage();
    expect(localStorage.getItem('site:/ai-map/:litorbits.filters.v2')).toBe('{"Level":["CS1"]}');
    expect(localStorage.getItem('litorbits.appearance.v1')).toBe('dark');
    expect(localStorage.length).toBe(2);
  });

  it('leave alone what is not the app’s, and the keys it retired', () => {
    localStorage.setItem('another-app.settings', '{}');
    for (const key of RETIRED_STORAGE_KEYS) localStorage.setItem(key, '[]');
    adoptLegacyStorage();
    expect(localStorage.getItem('another-app.settings')).toBe('{}');
    for (const key of RETIRED_STORAGE_KEYS) expect(localStorage.getItem(key)).toBe('[]');
  });
});
