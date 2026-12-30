import { corsHeaders, createAdminClient, requireAuthenticatedUser } from '../_shared/auth.ts';

/**
 * Self-service privacy rights Edge Function.
 *
 * Actions (POST JSON):
 *   - { action: "export" }:
 *       Returns a JSON snapshot of the signed-in user's central account data,
 *       excluding secrets (passwords, encrypted tokens, raw API keys, push
 *       tokens). Writes an audit log entry.
 *   - { action: "delete", confirm: "DELETE" }:
 *       Permanently deletes the signed-in user's central Auth account (which
 *       cascades profiles/settings/content/connections/consents), deletes the
 *       user's stored media objects and own problem reports, and writes a
 *       minimal audit log entry before deletion.
 *
 * The last active Admin cannot self-delete, matching the admin removal guard.
 * Secrets are never returned; a user's separate workspace Supabase project is
 * not touched (the user controls that project).
 */

const BUCKET = 'clipverse-media';
const UUID_SAFE_REMOVE_CHUNK = 100;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function readRows<T = unknown>(
  // deno-lint-ignore no-explicit-any
  query: PromiseLike<{ data: T | null; error: { message?: string } | null }>,
  label: string
): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`Could not read ${label}: ${error.message ?? 'database error'}`);
  return (data ?? ([] as unknown as T));
}

async function exportAccountData(
  // deno-lint-ignore no-explicit-any
  adminClient: any,
  userId: string
) {
  const [
    profile,
    userSettings,
    userConnections,
    workspaceCreds,
    videoSources,
    discoveredVideos,
    processingJobs,
    clips,
    socialAccounts,
    publishingJobs,
    clipAnalytics,
    notifications,
    deviceTokens,
    problemReports,
    legalConsents,
    legalDocuments,
  ] = await Promise.all([
    readRows(adminClient.from('profiles').select('*').eq('id', userId).maybeSingle(), 'profile'),
    readRows(adminClient.from('user_settings').select('*').eq('user_id', userId).maybeSingle(), 'settings'),
    readRows(
      adminClient.from('user_connections').select('project_url, updated_at').eq('user_id', userId).maybeSingle(),
      'workspace connection'
    ),
    readRows(
      adminClient
        .from('user_database_credentials')
        .select(
          'target_supabase_url, target_anon_key_preview, schema_version, is_provisioned, last_verified_at, last_error, workspace_auth_email, workspace_user_id, workspace_linked_at, created_at, updated_at'
        )
        .eq('central_user_id', userId)
        .maybeSingle(),
      'workspace credential metadata'
    ),
    readRows(adminClient.from('video_sources').select('*').eq('owner_id', userId), 'video sources'),
    readRows(adminClient.from('discovered_videos').select('*').eq('owner_id', userId), 'discovered videos'),
    readRows(adminClient.from('processing_jobs').select('*').eq('owner_id', userId), 'processing jobs'),
    readRows(adminClient.from('clips').select('*').eq('owner_id', userId), 'clips'),
    readRows(
      adminClient
        .from('social_accounts')
        .select('id, platform, account_name, account_id, expires_at, is_active, permissions_granted, created_at')
        .eq('owner_id', userId),
      'social accounts'
    ),
    readRows(adminClient.from('publishing_jobs').select('*').eq('owner_id', userId), 'publishing jobs'),
    readRows(adminClient.from('clip_analytics').select('*').eq('owner_id', userId), 'clip analytics'),
    readRows(adminClient.from('notifications').select('*').eq('user_id', userId), 'notifications'),
    readRows(
      adminClient.from('device_tokens').select('platform, updated_at').eq('user_id', userId),
      'device tokens'
    ),
    readRows(
      adminClient
        .from('problem_reports')
        .select(
          'ticket_id, reporter_name, reporter_email, category, request_type, summary, description, expected_behavior, actual_behavior, steps_to_reproduce, screenshot_url, app_version, device_model, os_info, current_screen, diagnostics, status, created_at, updated_at'
        )
        .eq('user_id', userId),
      'problem reports'
    ),
    readRows(
      adminClient
        .from('user_legal_consents')
        .select('doc_type, doc_version, status, method, accepted_at, created_at')
        .eq('user_id', userId)
        .order('accepted_at', { ascending: false }),
      'legal consents'
    ),
    readRows(
      adminClient
        .from('legal_documents')
        .select('doc_type, version, title, effective_date, is_current, summary')
        .order('doc_type', { ascending: true }),
      'legal document versions'
    ),
  ]);

  return {
    export_generated_at: new Date().toISOString(),
    account: profile,
    legal_documents: legalDocuments,
    data: {
      user_settings: userSettings,
      workspace_connection: userConnections,
      workspace_credential_metadata: workspaceCreds,
      video_sources: videoSources,
      discovered_videos: discoveredVideos,
      processing_jobs: processingJobs,
      clips,
      social_accounts: socialAccounts,
      publishing_jobs: publishingJobs,
      clip_analytics: clipAnalytics,
      notifications,
      device_tokens: deviceTokens,
      problem_reports: problemReports,
      legal_consents: legalConsents,
    },
    excluded_for_security: [
      'passwords and authentication secrets (handled by Supabase Auth)',
      'encrypted social/workspace access tokens and workspace passwords',
      'raw API/OAuth client secrets stored in the shared credential vault',
      'push notification device token values',
      'other users\' data and internal admin notes',
    ],
  };
}

async function collectStorageFiles(
  // deno-lint-ignore no-explicit-any
  adminClient: any,
  prefix: string,
  depth = 0
): Promise<string[]> {
  if (depth > 6) return [];
  const { data, error } = await adminClient.storage
    .from(BUCKET)
    .list(prefix, { limit: 1000, offset: 0 });
  if (error) throw new Error(`Could not list stored files: ${error.message}`);
  const paths: string[] = [];
  for (const entry of data ?? []) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    // Supabase Storage folder entries have a null id; recurse into them.
    if (!entry.id) {
      paths.push(...(await collectStorageFiles(adminClient, path, depth + 1)));
    } else {
      paths.push(path);
    }
  }
  return paths;
}

async function deleteStoredMedia(
  // deno-lint-ignore no-explicit-any
  adminClient: any,
  userId: string
): Promise<number> {
  const paths = new Set<string>();

  const { data: clipRows } = await adminClient
    .from('clips')
    .select('storage_path, thumbnail_storage_path')
    .eq('owner_id', userId);
  for (const row of clipRows ?? []) {
    if (typeof row.storage_path === 'string' && row.storage_path.trim()) {
      paths.add(row.storage_path.trim());
    }
    if (typeof row.thumbnail_storage_path === 'string' && row.thumbnail_storage_path.trim()) {
      paths.add(row.thumbnail_storage_path.trim());
    }
  }

  const { data: reportRows } = await adminClient
    .from('problem_reports')
    .select('screenshot_url')
    .eq('user_id', userId);
  for (const row of reportRows ?? []) {
    if (typeof row.screenshot_url === 'string' && row.screenshot_url.trim()) {
      paths.add(row.screenshot_url.trim());
    }
  }

  // Also sweep known per-user folders to catch older rows without stored paths
  // and both current (`<uid>/reports/...`) and legacy (`reports/<uid>/...`) report paths.
  // Missing folders list as empty without error; a real storage failure aborts
  // deletion so the response never claims success while files remain.
  for (const prefix of [
    `${userId}/clips`,
    `${userId}/thumbs`,
    `${userId}/reports`,
    `reports/${userId}`,
  ]) {
    const listed = await collectStorageFiles(adminClient, prefix);
    for (const path of listed) paths.add(path);
  }

  const allPaths = Array.from(paths);
  for (let i = 0; i < allPaths.length; i += UUID_SAFE_REMOVE_CHUNK) {
    const chunk = allPaths.slice(i, i + UUID_SAFE_REMOVE_CHUNK);
    const { error } = await adminClient.storage.from(BUCKET).remove(chunk);
    if (error) {
      throw new Error(`Could not delete stored media (${chunk.length} object(s)): ${error.message}`);
    }
  }
  return allPaths.length;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const adminClient = createAdminClient();
    const { user, profile } = await requireAuthenticatedUser(req, adminClient);
    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === 'string' ? body.action : '';

    if (action === 'export') {
      const exportPayload = await exportAccountData(adminClient, user.id);

      // Record the fulfilled data-access request without blocking the export
      // if the audit insert itself fails.
      try {
        await adminClient.from('audit_logs').insert({
          actor_id: user.id,
          action: 'privacy.data_exported',
          target_table: 'profiles',
          target_id: user.id,
          metadata: { format: 'json' },
        });
      } catch {
        // ignore audit write failure
      }

      return jsonResponse({
        success: true,
        exported_at: exportPayload.export_generated_at,
        export: exportPayload,
      });
    }

    if (action === 'delete') {
      if (body?.confirm !== 'DELETE') {
        return jsonResponse(
          { error: 'Deletion requires confirmation: send { action: "delete", confirm: "DELETE" }.' },
          400
        );
      }

      // Preserve the platform invariant: never remove the last active Admin.
      if (profile.role === 'admin') {
        const { count, error: countError } = await adminClient
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'admin')
          .eq('is_active', true);
        if (countError) {
          return jsonResponse({ error: `Could not verify admin safety: ${countError.message}` }, 500);
        }
        if ((count ?? 0) <= 1) {
          return jsonResponse(
            { error: 'The last active Admin cannot delete their own account. Promote another active Admin first.' },
            400
          );
        }
      }

      let mediaRemoved = 0;
      try {
        mediaRemoved = await deleteStoredMedia(adminClient, user.id);
      } catch (cleanupError) {
        const message = cleanupError instanceof Error ? cleanupError.message : 'Storage cleanup failed';
        return jsonResponse(
          { error: `Account was not deleted because stored media cleanup failed: ${message}` },
          500
        );
      }

      const { error: reportsError } = await adminClient
        .from('problem_reports')
        .delete()
        .eq('user_id', user.id);
      if (reportsError) {
        return jsonResponse(
          { error: `Account was not deleted because support reports could not be removed: ${reportsError.message}` },
          500
        );
      }

      try {
        await adminClient.from('audit_logs').insert({
          actor_id: user.id,
          action: 'account.self_deleted',
          target_table: 'profiles',
          target_id: user.id,
          metadata: {
            self_service: true,
            media_objects_removed: mediaRemoved,
          },
        });
      } catch {
        // Do not block an erasure request on audit logging.
      }

      const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
      if (deleteError) {
        return jsonResponse(
          { error: `Could not delete account: ${deleteError.message}` },
          500
        );
      }

      return jsonResponse({
        success: true,
        deleted: true,
        media_objects_removed: mediaRemoved,
        retained:
          'Minimal audit/security logs and provider backups may persist for their configured retention periods; posts already published to third-party platforms are controlled by those platforms. A separate workspace Supabase project you own is not deleted automatically.',
      });
    }

    return jsonResponse({ error: 'Invalid action. Use "export" or "delete".' }, 400);
  } catch (err) {
    if (err instanceof Response) return err;
    const message = err instanceof Error ? err.message : 'Internal server error';
    return jsonResponse({ error: message }, 500);
  }
});
