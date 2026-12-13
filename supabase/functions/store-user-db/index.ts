import { corsHeaders, createAdminClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { decryptSecret, encryptSecret, maskSecret } from '../_shared/crypto.ts';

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

    if (action === 'get') {
      const { data, error } = await adminClient
        .from('user_database_credentials')
        .select('target_supabase_url, target_anon_key_encrypted, target_anon_key_preview, schema_version, is_provisioned, last_verified_at, last_error')
        .eq('central_user_id', user.id)
        .single();

      if (error || !data) {
        return new Response(JSON.stringify({ configured: false }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const anonKey = body?.includeKey && encryptionKey
        ? await decryptSecret(data.target_anon_key_encrypted, encryptionKey)
        : undefined;

      return new Response(
        JSON.stringify({
          configured: true,
          targetSupabaseUrl: data.target_supabase_url,
          anonKeyPreview: data.target_anon_key_preview,
          anonKey,
          schemaVersion: data.schema_version,
          isProvisioned: data.is_provisioned,
          lastVerifiedAt: data.last_verified_at,
          lastError: data.last_error,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'upsert') {
      if (!encryptionKey || encryptionKey.length < 16) {
        return new Response(
          JSON.stringify({ error: 'Server ENCRYPTION_KEY is not configured.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const targetUrl = typeof body?.targetSupabaseUrl === 'string' ? body.targetSupabaseUrl.trim().replace(/\/+$/, '') : '';
      const targetAnonKey = typeof body?.targetAnonKey === 'string' ? body.targetAnonKey.trim() : '';

      if (!targetUrl.startsWith('https://') || !targetAnonKey) {
        return new Response(
          JSON.stringify({ error: 'Valid HTTPS Supabase URL and Anon Key are required.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const encrypted = await encryptSecret(targetAnonKey, encryptionKey);
      const preview = maskSecret(targetAnonKey);

      const { error } = await adminClient.from('user_database_credentials').upsert(
        {
          central_user_id: user.id,
          target_supabase_url: targetUrl,
          target_anon_key_encrypted: encrypted,
          target_anon_key_preview: preview,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'central_user_id' }
      );

      if (error) throw new Error(error.message);

      return new Response(JSON.stringify({ success: true, anonKeyPreview: preview }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      await adminClient.from('user_database_credentials').delete().eq('central_user_id', user.id);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
