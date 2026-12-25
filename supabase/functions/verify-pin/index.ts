import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import bcrypt from 'https://esm.sh/bcryptjs@2.4.3';

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 5;
const OPERATOR_TTL_SECONDS = 4 * 60 * 60; // 4 hours

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

async function signOperatorContext(payload: Record<string, unknown>, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const body = btoa(JSON.stringify(payload));
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuffer)));
  return `${body}.${sig}`;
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
      return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { profile_id, pin } = (await req.json()) as {
      profile_id?: string;
      pin?: string;
    };

    if (!profile_id || !pin || !/^\d{4,6}$/.test(pin)) {
      return new Response(JSON.stringify({ error: 'Valid profile_id and 4-6 digit PIN required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Resolve caller's tenant from app_metadata or profile
    let callerTenantId = (user.app_metadata?.tenant_id as string | undefined) ?? null;
    if (!callerTenantId) {
      const { data: callerProfile } = await admin
        .from('profiles')
        .select('tenant_id, is_active')
        .eq('id', user.id)
        .single();
      if (!callerProfile?.is_active) {
        return new Response(JSON.stringify({ error: 'Device session is inactive' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      callerTenantId = callerProfile.tenant_id;
    }

    const { data: staff, error: staffErr } = await admin
      .from('profiles')
      .select(
        'id, tenant_id, location_id, full_name, role, pin_hash, pin_code_hash, pin_attempts, pin_locked_until, is_active'
      )
      .eq('id', profile_id)
      .eq('tenant_id', callerTenantId)
      .single();

    if (staffErr || !staff) {
      return new Response(JSON.stringify({ error: 'Staff profile not found in tenant' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!staff.is_active) {
      return new Response(JSON.stringify({ error: 'Staff account is deactivated' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check active lockout
    if (staff.pin_locked_until && new Date(staff.pin_locked_until).getTime() > Date.now()) {
      const retryAfterSec = Math.ceil(
        (new Date(staff.pin_locked_until).getTime() - Date.now()) / 1000
      );
      return new Response(
        JSON.stringify({
          error: `PIN locked due to too many failed attempts. Try again in ${Math.ceil(
            retryAfterSec / 60
          )} minute(s).`,
          locked_until: staff.pin_locked_until,
          retry_after_seconds: retryAfterSec,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const storedHash = staff.pin_hash ?? staff.pin_code_hash;
    if (!storedHash) {
      return new Response(JSON.stringify({ error: 'PIN not configured for this staff member' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let isValid = false;
    if (storedHash.startsWith('$2')) {
      isValid = bcrypt.compareSync(pin, storedHash);
    } else {
      // Legacy SHA-256 fallback
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      isValid = hex === storedHash;
    }

    if (!isValid) {
      const nextAttempts = (staff.pin_attempts ?? 0) + 1;
      const shouldLock = nextAttempts >= MAX_PIN_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
        : null;

      await admin
        .from('profiles')
        .update({
          pin_attempts: nextAttempts,
          pin_locked_until: lockedUntil,
        })
        .eq('id', staff.id);

      await admin.from('auth_audit_logs').insert({
        tenant_id: staff.tenant_id,
        user_id: user.id,
        actor_profile_id: staff.id,
        action: 'pin_failed',
        metadata: { attempts: nextAttempts, locked: shouldLock },
      });

      return new Response(
        JSON.stringify({
          error: shouldLock
            ? `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`
            : 'Invalid PIN.',
          attempts_remaining: Math.max(0, MAX_PIN_ATTEMPTS - nextAttempts),
          locked_until: lockedUntil,
        }),
        {
          status: shouldLock ? 429 : 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Success: reset attempts and log switch
    await admin
      .from('profiles')
      .update({ pin_attempts: 0, pin_locked_until: null })
      .eq('id', staff.id);

    const { data: auditRow } = await admin
      .from('auth_audit_logs')
      .insert({
        tenant_id: staff.tenant_id,
        user_id: user.id,
        actor_profile_id: staff.id,
        action: 'pin_switch',
        metadata: { location_id: staff.location_id, role: staff.role },
      })
      .select('id')
      .single();

    const expiresAt = new Date(Date.now() + OPERATOR_TTL_SECONDS * 1000).toISOString();
    const signingSecret = Deno.env.get('OPERATOR_SIGNING_SECRET') ?? serviceRoleKey;
    const operatorToken = await signOperatorContext(
      {
        sub: staff.id,
        tenant_id: staff.tenant_id,
        location_id: staff.location_id,
        role: staff.role,
        audit_id: auditRow?.id ?? null,
        exp: Math.floor(Date.now() / 1000) + OPERATOR_TTL_SECONDS,
      },
      signingSecret
    );

    return new Response(
      JSON.stringify({
        operator: {
          id: staff.id,
          tenant_id: staff.tenant_id,
          location_id: staff.location_id,
          full_name: staff.full_name,
          role: staff.role,
          is_active: staff.is_active,
        },
        audit_id: auditRow?.id ?? null,
        operator_token: operatorToken,
        expires_at: expiresAt,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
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
