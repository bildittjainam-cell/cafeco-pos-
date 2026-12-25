import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import bcrypt from 'https://esm.sh/bcryptjs@2.4.3';

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

const ALLOWED_INVITE_ROLES = new Set(['manager', 'cashier', 'kitchen']);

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
    const callerLocationId = user.app_metadata?.location_id as string | undefined;
    const callerActive = user.app_metadata?.is_active as boolean | undefined;

    if (!callerTenantId || !callerActive || !['owner', 'manager', 'admin'].includes(callerRole ?? '')) {
      return new Response(
        JSON.stringify({ error: 'Only active owners or managers can invite staff' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = (await req.json()) as {
      email?: string;
      password?: string;
      full_name?: string;
      role?: string;
      location_id?: string;
      pin?: string;
    };

    const email = body.email?.trim().toLowerCase();
    const fullName = body.full_name?.trim();
    const role = body.role?.trim();
    const pin = body.pin?.trim();
    const targetLocationId = body.location_id ?? callerLocationId ?? null;

    if (!email || !fullName || !role || !ALLOWED_INVITE_ROLES.has(role)) {
      return new Response(
        JSON.stringify({
          error: 'Valid email, full_name, and role (manager, cashier, or kitchen) are required',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!pin || !/^\d{4,6}$/.test(pin)) {
      return new Response(JSON.stringify({ error: 'PIN must be 4 to 6 digits' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Verify location belongs to caller's tenant if provided
    if (targetLocationId) {
      const { data: loc } = await admin
        .from('locations')
        .select('id')
        .eq('id', targetLocationId)
        .eq('tenant_id', callerTenantId)
        .single();
      if (!loc) {
        return new Response(JSON.stringify({ error: 'Location does not belong to this tenant' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const generatedPassword = body.password?.trim() || `${crypto.randomUUID()}!Aa1`;

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: generatedPassword,
      email_confirm: true,
      app_metadata: {
        invited_by_admin: true,
        tenant_id: callerTenantId,
        location_id: targetLocationId,
        role,
        is_active: true,
      },
      user_metadata: {
        full_name: fullName,
      },
    });

    if (createErr || !created.user) {
      return new Response(JSON.stringify({ error: createErr?.message ?? 'Failed to create user' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const pinHash = bcrypt.hashSync(pin, 10);

    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .insert({
        id: created.user.id,
        tenant_id: callerTenantId,
        location_id: targetLocationId,
        full_name: fullName,
        role,
        pin_hash: pinHash,
        pin_code_hash: pinHash,
        is_active: true,
      })
      .select('id, tenant_id, location_id, full_name, role, is_active, created_at')
      .single();

    if (profileErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return new Response(JSON.stringify({ error: profileErr.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await admin.from('auth_audit_logs').insert({
      tenant_id: callerTenantId,
      user_id: user.id,
      actor_profile_id: profile.id,
      action: 'staff_invited',
      metadata: { role, location_id: targetLocationId, email },
    });

    return new Response(JSON.stringify({ profile }), {
      status: 201,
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
