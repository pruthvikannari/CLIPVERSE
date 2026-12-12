import { corsHeaders, createAdminClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { decryptSecret } from '../_shared/crypto.ts';

const REQUIRED_TABLES = [
  'profiles',
  'video_sources',
  'processing_jobs',
  'clips',
  'publishing_jobs',
  'social_accounts',
  'clip_analytics',
  'notifications',
  'clipping_engines',
];

function extractProjectRef(url: string): string | null {
  const match = url.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  return match ? match[1] : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = createAdminClient();
    const { user } = await requireAuthenticatedUser(req, adminClient);
    const encryptionKey = Deno.env.get('ENCRYPTION_KEY') ?? '';
    const body = await req.json();
    const action = body?.action as string;

    const { data: credRow, error: credErr } = await adminClient
      .from('user_database_credentials')
      .select('*')
      .eq('central_user_id', user.id)
      .single();

    if (credErr || !credRow) {
      return new Response(
        JSON.stringify({ error: 'Save your target Supabase URL and Anon Key first.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const targetUrl = (credRow.target_supabase_url as string).replace(/\/+$/, '');
    const targetAnonKey = encryptionKey
      ? await decryptSecret(credRow.target_anon_key_encrypted as string, encryptionKey)
      : '';

    if (action === 'auto_provision') {
      const pat = typeof body?.supabasePat === 'string' ? body.supabasePat.trim() : '';
      const templateSql = typeof body?.templateSql === 'string' ? body.templateSql : '';
      const projectRef = extractProjectRef(targetUrl);

      if (!projectRef) {
        return new Response(
          JSON.stringify({ error: 'Could not extract Supabase project ref from URL.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!pat.startsWith('sbp_')) {
        return new Response(
          JSON.stringify({ error: 'Valid Supabase Personal Access Token (starting with sbp_) is required.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!templateSql.trim()) {
        return new Response(
          JSON.stringify({ error: 'Template SQL payload is required.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Execute template SQL via Supabase Management API (PAT is never stored)
      const mgmtRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${pat}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: templateSql }),
      });

      if (!mgmtRes.ok) {
        const errText = await mgmtRes.text();
        await adminClient
          .from('user_database_credentials')
          .update({ last_error: `Auto-provision failed (${mgmtRes.status}): ${errText.slice(0, 200)}` })
          .eq('central_user_id', user.id);
        return new Response(
          JSON.stringify({ ok: false, error: `Supabase Management API error (${mgmtRes.status}): ${errText}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      await adminClient
        .from('user_database_credentials')
        .update({
          is_provisioned: true,
          last_verified_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('central_user_id', user.id);

      return new Response(JSON.stringify({ ok: true, isProvisioned: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'verify') {
      const missingTables: string[] = [];
      for (const table of REQUIRED_TABLES) {
        const res = await fetch(`${targetUrl}/rest/v1/${table}?select=id&limit=1`, {
          headers: {
            apikey: targetAnonKey,
            Authorization: `Bearer ${targetAnonKey}`,
          },
        });
        if (res.status === 404) {
          missingTables.push(table);
        }
      }

      const isProvisioned = missingTables.length === 0;
      const lastError = isProvisioned
        ? null
        : `Missing tables in target database: ${missingTables.join(', ')}`;

      await adminClient
        .from('user_database_credentials')
        .update({
          is_provisioned: isProvisioned,
          last_verified_at: new Date().toISOString(),
          last_error: lastError,
        })
        .eq('central_user_id', user.id);

      return new Response(
        JSON.stringify({ ok: isProvisioned, isProvisioned, missingTables, error: lastError }),
        { status: isProvisioned ? 200 : 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof Response) return err;
    const message = err instanceof Error ? err.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
