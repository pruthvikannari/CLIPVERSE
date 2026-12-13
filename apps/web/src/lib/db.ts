/**
 * Chooses where workspace data lives.
 *
 * Default: the project compiled into the APK (`VITE_SUPABASE_URL`) — the
 * single-project deployment path, which is also the only path the cloud worker
 * processes today.
 *
 * Opt-in: once a user links their own database *and* enables the beta data-plane
 * toggle in Connections, `db()` returns that project's client, so clips, jobs,
 * sources and publishing data come from their database.
 *
 * Keep authentication (`supabase.auth`), Edge Functions (`supabase.functions`),
 * push tokens, account connections and admin reporting on the central client.
 */

import { supabase } from './supabase';
import { getWorkspaceClient, isWorkspaceDataPlaneEnabled } from './workspace';

export function isUsingWorkspaceDatabase(): boolean {
  return isWorkspaceDataPlaneEnabled() && getWorkspaceClient() !== null;
}

export function db() {
  return isUsingWorkspaceDatabase() ? getWorkspaceClient()! : supabase;
}
