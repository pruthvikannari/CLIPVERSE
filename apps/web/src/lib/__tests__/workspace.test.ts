import { describe, expect, it } from 'vitest';
import {
  generateWorkspacePassword,
  isWorkspaceActive,
  isWorkspaceDataPlaneEnabled,
  normalizeWorkspaceUrl,
  workspaceAuthEmail,
} from '../workspace';

describe('workspace url', () => {
  it('accepts a normal Supabase project url and strips the trailing slash', () => {
    expect(normalizeWorkspaceUrl('https://abcdwxyz.supabase.co/')).toBe('https://abcdwxyz.supabase.co');
    expect(normalizeWorkspaceUrl('  https://abcdwxyz.supabase.co  ')).toBe('https://abcdwxyz.supabase.co');
  });

  it('rejects anything that is not a bare https origin', () => {
    expect(normalizeWorkspaceUrl('')).toBeNull();
    expect(normalizeWorkspaceUrl('http://abcdwxyz.supabase.co')).toBeNull();
    expect(normalizeWorkspaceUrl('https://abcdwxyz.supabase.co/rest/v1')).toBeNull();
    expect(normalizeWorkspaceUrl('not a url')).toBeNull();
    expect(normalizeWorkspaceUrl('https://localhost')).toBeNull();
  });
});

describe('workspace account identity', () => {
  it('reuses the central email when the account has one', () => {
    expect(workspaceAuthEmail('user-1', 'Creator@Example.com')).toBe('creator@example.com');
  });

  it('derives a deterministic address for guest accounts', () => {
    const first = workspaceAuthEmail('8d1c0a2e-1111-2222-3333-444455556666', null);
    const second = workspaceAuthEmail('8d1c0a2e-1111-2222-3333-444455556666');

    expect(first).toBe(second);
    expect(first).toBe('8d1c0a2e-1111-2222-3333-444455556666@workspace.clipverse.local');
  });
});

describe('workspace password', () => {
  it('generates a 32 character password with enough variety', () => {
    const first = generateWorkspacePassword();
    const second = generateWorkspacePassword();

    expect(first).toHaveLength(32);
    expect(first).toMatch(/^[A-Za-z0-9]+$/);
    expect(first).not.toBe(second);
  });
});

describe('workspace state defaults', () => {
  it('starts disconnected with the data plane off', () => {
    expect(isWorkspaceActive()).toBe(false);
    expect(isWorkspaceDataPlaneEnabled()).toBe(false);
  });
});
