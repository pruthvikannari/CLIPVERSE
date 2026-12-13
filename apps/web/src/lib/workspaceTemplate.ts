/**
 * CLIPVERSE workspace database template.
 *
 * The single source of truth is `supabase/templates/user_workspace_template.sql`
 * (combined, idempotent migrations 0001–0006). It is bundled into the app so the
 * Connections screen and the Setup Assistant can hand it to the user without any
 * network round-trip — that is what makes "zero-CLI" provisioning work on Android.
 */

import workspaceTemplateSql from '../../../../supabase/templates/user_workspace_template.sql?raw';

export const WORKSPACE_TEMPLATE_SQL: string = workspaceTemplateSql;

/** Human-readable path inside the repository, used in copy and documentation. */
export const WORKSPACE_TEMPLATE_REPO_PATH = 'supabase/templates/user_workspace_template.sql';

/**
 * GitHub `main` is the stable public location of the template. `develop` holds
 * it earlier (Phase 15 landed there first), so fall back to it if a user taps
 * the link before the release promotion.
 */
export const WORKSPACE_TEMPLATE_RAW_URL =
  'https://raw.githubusercontent.com/pruthvikannari/CLIPVERSE/main/supabase/templates/user_workspace_template.sql';

export const WORKSPACE_TEMPLATE_DEVELOP_RAW_URL =
  'https://raw.githubusercontent.com/pruthvikannari/CLIPVERSE/develop/supabase/templates/user_workspace_template.sql';

/**
 * Supabase SQL Editor accepts a `content` query parameter that pre-fills the
 * editor. The `_` placeholder resolves to the project the user has selected, so
 * this link works for anybody who is signed in to the dashboard.
 *
 * Docs: https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
 *
 * Keep this for small snippets only: the full template is ~58 KB, which encodes
 * to a ~300 KB URL that Android cannot reliably hand to a browser (the intent is
 * dropped or the address is truncated). Use `workspaceTemplateEditorUrl()`
 * instead of this function when the SQL is large.
 */
export function workspaceTemplatePrefillUrl(sql: string = WORKSPACE_TEMPLATE_SQL): string {
  return `https://supabase.com/dashboard/project/_/sql/new?content=${encodeURIComponent(sql)}`;
}

/**
 * URLs above roughly 8 KB are unreliable on Android (custom tabs drop the
 * intent, and some browsers truncate the address bar). 6 KB leaves headroom.
 */
export const WORKSPACE_TEMPLATE_PREFILL_LIMIT = 6000;

/** True when the SQL is small enough to survive a prefilled editor URL. */
export function canPrefillWorkspaceTemplate(sql: string = WORKSPACE_TEMPLATE_SQL): boolean {
  return encodeURIComponent(sql).length <= WORKSPACE_TEMPLATE_PREFILL_LIMIT;
}

/**
 * Safe editor link: the prefilled URL for small snippets, otherwise the plain
 * SQL editor (the user pastes the template copied from the app). Never returns
 * a URL large enough to break an Android intent.
 */
export function workspaceTemplateEditorUrl(sql: string = WORKSPACE_TEMPLATE_SQL): string {
  return canPrefillWorkspaceTemplate(sql)
    ? workspaceTemplatePrefillUrl(sql)
    : SUPABASE_SQL_EDITOR_URL;
}

/** Fresh-project link, used as the very first step of the template flow. */
export const SUPABASE_NEW_PROJECT_URL = 'https://supabase.com/dashboard/new/_';
export const SUPABASE_SQL_EDITOR_URL = 'https://supabase.com/dashboard/project/_/sql/new';
export const SUPABASE_API_SETTINGS_URL = 'https://supabase.com/dashboard/project/_/settings/api';
