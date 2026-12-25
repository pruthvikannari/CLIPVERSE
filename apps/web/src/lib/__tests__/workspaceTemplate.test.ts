import { describe, expect, it } from 'vitest';
import {
  SUPABASE_SQL_EDITOR_URL,
  WORKSPACE_TEMPLATE_DEVELOP_RAW_URL,
  WORKSPACE_TEMPLATE_REPO_PATH,
  WORKSPACE_TEMPLATE_SQL,
  canPrefillWorkspaceTemplate,
  workspaceTemplateEditorUrl,
  workspaceTemplatePrefillUrl,
} from '../workspaceTemplate';

describe('workspace template', () => {
  it('bundles the real template SQL', () => {
    expect(WORKSPACE_TEMPLATE_SQL.length).toBeGreaterThan(1000);
    expect(WORKSPACE_TEMPLATE_SQL.toLowerCase()).toContain('create table');
    expect(WORKSPACE_TEMPLATE_SQL.toLowerCase()).toContain('row level security');
  });

  it('never ships the central credential vault in the user template', () => {
    expect(WORKSPACE_TEMPLATE_SQL).not.toContain('user_database_credentials');
  });

  it('builds a Supabase SQL Editor prefill link that round-trips the SQL', () => {
    const url = workspaceTemplatePrefillUrl('select 1;\nselect 2;');
    const parsed = new URL(url);

    expect(parsed.origin + parsed.pathname).toBe(
      'https://supabase.com/dashboard/project/_/sql/new'
    );
    expect(parsed.searchParams.get('content')).toBe('select 1;\nselect 2;');
  });

  it('never puts the full template in the URL (Android drops huge intents)', () => {
    expect(canPrefillWorkspaceTemplate()).toBe(false);
    expect(workspaceTemplateEditorUrl()).toBe(SUPABASE_SQL_EDITOR_URL);
    expect(workspaceTemplateEditorUrl().length).toBeLessThan(200);
    expect(workspaceTemplateEditorUrl()).not.toContain('content=');
  });

  it('still prefills the editor for a short snippet', () => {
    expect(canPrefillWorkspaceTemplate('select 1;')).toBe(true);
    expect(workspaceTemplateEditorUrl('select 1;')).toContain('content=select%201%3B');
  });

  it('exposes stable links for the UI and the assistant', () => {
    expect(SUPABASE_SQL_EDITOR_URL).toBe('https://supabase.com/dashboard/project/_/sql/new');
    expect(WORKSPACE_TEMPLATE_DEVELOP_RAW_URL.endsWith(WORKSPACE_TEMPLATE_REPO_PATH)).toBe(true);
  });
});
