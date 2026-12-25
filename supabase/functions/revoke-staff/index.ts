import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const callerRole = user.app_metadata?.role as string | undefined;
    const callerTenantId = user.app_metadata?.tenant_id as string | undefined;
    const callerActive = user.app_metadata?.is_active as boolean | undefined;

    if (!callerTenantId || !callerActive || !['owner', 'manager', 'admin'].includes(callerRole ?? '')) {
      return new Response(
        JSON.stringify({ error: 'Only active owners or managers can revoke staff' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { profile_id, reason } = (await req.json()) as {
      profile_id?: string;
      reason?: string;
    };

    if (!profile_id) {
      return new Response(JSON.stringify({ error: 'profile_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (profile_id === user.id) {
      return new Response(JSON.stringify({ error: 'Cannot revoke your own active session' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: target, error: targetErr } = await admin
      .from('profiles')
      .select('id, tenant_id, role, is_active')
      .eq('id', profile_id)
      .eq('tenant_id', callerTenantId)
      .single();

    if (targetErr || !target) {
      return new Response(JSON.stringify({ error: 'Target staff profile not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (target.role === 'owner' && callerRole !== 'owner') {
      return new Response(JSON.stringify({ error: 'Managers cannot revoke an owner account' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Immediately deactivate profile in PostgreSQL
    const { error: updateErr } = await admin
      .from('profiles')
      .update({ is_active: false })
      .eq('id', target.id);

    if (updateErr) {
      return new Response(JSON.stringify({ error: updateErr.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Sync app_metadata and revoke all active sessions / refresh tokens
    const { data: authUser } = await admin.auth.admin.getUserById(target.id);
    const existingAppMeta = authUser?.user?.app_metadata ?? {};
    await admin.auth.admin.updateUserById(target.id, {
      app_metadata: {
        ...existingAppMeta,
        is_active: false,
      },
    });
    await admin.auth.admin.signOut(target.id, 'global');

    // 3. Record audit log
    await admin.from('auth_audit_logs').insert({
      tenant_id: callerTenantId,
      user_id: user.id,
      actor_profile_id: target.id,
      action: 'staff_revoked',
      metadata: { reason: reason ?? 'revoked_by_admin', revoked_role: target.role },
    });

    return new Response(JSON.stringify({ success: true, profile_id: target.id }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
