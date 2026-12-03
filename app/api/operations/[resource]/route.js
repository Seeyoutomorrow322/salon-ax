import { createClient } from '@/lib/supabase/server';

const RESOURCES = new Set([
  'membership',
  'staff',
  'inventory',
  'settings',
  'reports',
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonError(code, status = 400) {
  return Response.json({ code }, { status });
}

function validText(value, maxLength) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

function validNonNegativeNumber(value, max = 100000000) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= max
  );
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function getResource(context) {
  const { resource } = await context.params;
  return RESOURCES.has(resource) ? resource : null;
}

export async function GET(request, context) {
  const resource = await getResource(context);
  if (!resource) return jsonError('NOT_FOUND', 404);

  let reportStart;
  let reportEnd;
  if (resource === 'reports') {
    const params = new URL(request.url).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    if (!validDate(from) || !validDate(to) || from > to) {
      return jsonError('INVALID_DATE_RANGE');
    }
    reportStart = `${from}T00:00:00.000Z`;
    const end = new Date(`${to}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    reportEnd = end.toISOString();
  }

  try {
    const supabase = await createClient();

    if (resource === 'membership') {
      const [accountsResult, customersResult] = await Promise.all([
        supabase
          .from('membership_accounts')
          .select('id, customer_id, points, tier, joined_at')
          .order('joined_at', { ascending: false }),
        supabase
          .from('customers')
          .select('id, name_cn, name_kr, name_en')
          .order('name_cn', { ascending: true }),
      ]);
      if (accountsResult.error || customersResult.error) {
        console.error('Membership data could not be loaded.');
        return jsonError('LOAD_FAILED', 500);
      }
      return Response.json({
        accounts: accountsResult.data ?? [],
        customers: customersResult.data ?? [],
      });
    }

    if (resource === 'staff') {
      const { data, error } = await supabase
        .from('staff')
        .select('id, name, role, phone, active, created_at')
        .order('name', { ascending: true });
      if (error) {
        console.error('Staff data could not be loaded.');
        return jsonError('LOAD_FAILED', 500);
      }
      return Response.json({ items: data ?? [] });
    }

    if (resource === 'inventory') {
      const [itemsResult, settingsResult] = await Promise.all([
        supabase
          .from('inventory_items')
          .select('id, name, category, quantity, unit, low_stock_threshold, unit_cost')
          .order('name', { ascending: true }),
        supabase
          .from('salon_settings')
          .select('currency, low_stock_threshold')
          .eq('id', 1)
          .single(),
      ]);
      if (itemsResult.error || settingsResult.error) {
        console.error('Inventory data could not be loaded.');
        return jsonError('LOAD_FAILED', 500);
      }
      return Response.json({
        items: itemsResult.data ?? [],
        currency: settingsResult.data.currency,
        defaultLowStockThreshold: settingsResult.data.low_stock_threshold,
      });
    }

    if (resource === 'settings') {
      const { data, error } = await supabase
        .from('salon_settings')
        .select('salon_name, currency, low_stock_threshold, updated_at')
        .eq('id', 1)
        .single();
      if (error) {
        console.error('Salon settings could not be loaded.');
        return jsonError('LOAD_FAILED', 500);
      }
      return Response.json({ settings: data });
    }

    const { data, error } = await supabase.rpc('get_business_report', {
      p_start: reportStart,
      p_end: reportEnd,
    });
    if (error) {
      console.error('Business report could not be loaded.');
      return jsonError('REPORT_FAILED', 500);
    }
    return Response.json({ report: data?.[0] ?? null });
  } catch {
    console.error('Operations data could not be loaded.');
    return jsonError('LOAD_FAILED', 500);
  }
}

export async function POST(request, context) {
  const resource = await getResource(context);
  if (!resource) return jsonError('NOT_FOUND', 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError('INVALID_INPUT');
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonError('INVALID_INPUT');
  }

  try {
    if (resource === 'membership') {
      if (typeof body.customerId !== 'string' || !UUID_PATTERN.test(body.customerId)) {
        return jsonError('INVALID_INPUT');
      }
      const tier = body.tier ?? 'standard';
      if (!['standard', 'silver', 'gold', 'platinum'].includes(tier)) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('membership_accounts')
        .insert({ customer_id: body.customerId, tier })
        .select('id, customer_id, points, tier, joined_at')
        .single();
      if (error) {
        return jsonError(error.code === '23505' ? 'MEMBER_EXISTS' : 'SAVE_FAILED', error.code === '23505' ? 409 : 500);
      }
      return Response.json({ account: data }, { status: 201 });
    }

    if (resource === 'staff') {
      if (!validText(body.name, 80) || !validText(body.role, 60)) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('staff')
        .insert({
          name: body.name.trim(),
          role: body.role.trim(),
          phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : null,
        })
        .select('id, name, role, phone, active, created_at')
        .single();
      if (error) {
        console.error('Staff record could not be created.');
        return jsonError('SAVE_FAILED', 500);
      }
      return Response.json({ item: data }, { status: 201 });
    }

    if (resource === 'inventory') {
      if (
        !validText(body.name, 100) ||
        !validNonNegativeNumber(body.quantity) ||
        !validNonNegativeNumber(body.lowStockThreshold) ||
        !validNonNegativeNumber(body.unitCost) ||
        (body.category !== undefined && typeof body.category !== 'string') ||
        !validText(body.unit, 20)
      ) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('inventory_items')
        .insert({
          name: body.name.trim(),
          category: (body.category ?? '').trim().slice(0, 60),
          quantity: body.quantity,
          unit: body.unit.trim(),
          low_stock_threshold: body.lowStockThreshold,
          unit_cost: body.unitCost,
        })
        .select('id, name, category, quantity, unit, low_stock_threshold, unit_cost')
        .single();
      if (error) {
        console.error('Inventory item could not be created.');
        return jsonError('SAVE_FAILED', 500);
      }
      return Response.json({ item: data }, { status: 201 });
    }

    if (resource === 'settings') {
      if (
        !validText(body.salonName, 100) ||
        !['KRW', 'CNY', 'USD'].includes(body.currency) ||
        !validNonNegativeNumber(body.lowStockThreshold)
      ) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('salon_settings')
        .update({
          salon_name: body.salonName.trim(),
          currency: body.currency,
          low_stock_threshold: body.lowStockThreshold,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
        .select('salon_name, currency, low_stock_threshold, updated_at')
        .single();
      if (error) {
        console.error('Salon settings could not be saved.');
        return jsonError('SAVE_FAILED', 500);
      }
      return Response.json({ settings: data });
    }

    return jsonError('METHOD_NOT_ALLOWED', 405);
  } catch {
    console.error('Operations data could not be saved.');
    return jsonError('SAVE_FAILED', 500);
  }
}

export async function PATCH(request, context) {
  const resource = await getResource(context);
  if (!resource) return jsonError('NOT_FOUND', 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError('INVALID_INPUT');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonError('INVALID_INPUT');
  }

  try {
    if (resource === 'membership') {
      if (
        typeof body.id !== 'string' ||
        !UUID_PATTERN.test(body.id) ||
        (body.tier !== undefined &&
          !['standard', 'silver', 'gold', 'platinum'].includes(body.tier)) ||
        (body.pointsDelta !== undefined &&
          (!Number.isInteger(body.pointsDelta) ||
            body.pointsDelta === 0 ||
            Math.abs(body.pointsDelta) > 100000))
      ) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data: current, error: readError } = await supabase
        .from('membership_accounts')
        .select('points, tier')
        .eq('id', body.id)
        .maybeSingle();
      if (readError) return jsonError('SAVE_FAILED', 500);
      if (!current) return jsonError('NOT_FOUND', 404);
      const points =
        body.pointsDelta === undefined
          ? current.points
          : current.points + body.pointsDelta;
      if (points < 0) return jsonError('POINTS_TOO_LOW', 409);

      const update = { points, updated_at: new Date().toISOString() };
      if (body.tier !== undefined) update.tier = body.tier;
      const { data, error } = await supabase
        .from('membership_accounts')
        .update(update)
        .eq('id', body.id)
        .eq('points', current.points)
        .eq('tier', current.tier)
        .select('id, customer_id, points, tier, joined_at')
        .maybeSingle();
      if (error) return jsonError('SAVE_FAILED', 500);
      if (!data) return jsonError('RETRY_UPDATE', 409);
      return Response.json({ account: data });
    }

    if (resource === 'staff') {
      if (
        typeof body.id !== 'string' ||
        !UUID_PATTERN.test(body.id) ||
        !validText(body.name, 80) ||
        !validText(body.role, 60) ||
        typeof body.active !== 'boolean'
      ) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('staff')
        .update({
          name: body.name.trim(),
          role: body.role.trim(),
          phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : null,
          active: body.active,
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.id)
        .select('id, name, role, phone, active, created_at')
        .maybeSingle();
      if (error) return jsonError('SAVE_FAILED', 500);
      if (!data) return jsonError('NOT_FOUND', 404);
      return Response.json({ item: data });
    }

    if (resource === 'inventory') {
      if (
        typeof body.id !== 'string' ||
        !UUID_PATTERN.test(body.id) ||
        !validText(body.name, 100) ||
        !validNonNegativeNumber(body.quantity) ||
        !validNonNegativeNumber(body.lowStockThreshold) ||
        !validNonNegativeNumber(body.unitCost) ||
        (body.category !== undefined && typeof body.category !== 'string') ||
        !validText(body.unit, 20)
      ) {
        return jsonError('INVALID_INPUT');
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('inventory_items')
        .update({
          name: body.name.trim(),
          category: (body.category ?? '').trim().slice(0, 60),
          quantity: body.quantity,
          unit: body.unit.trim(),
          low_stock_threshold: body.lowStockThreshold,
          unit_cost: body.unitCost,
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.id)
        .select('id, name, category, quantity, unit, low_stock_threshold, unit_cost')
        .maybeSingle();
      if (error) return jsonError('SAVE_FAILED', 500);
      if (!data) return jsonError('NOT_FOUND', 404);
      return Response.json({ item: data });
    }

    return jsonError('METHOD_NOT_ALLOWED', 405);
  } catch {
    console.error('Operations data could not be updated.');
    return jsonError('SAVE_FAILED', 500);
  }
}

export async function DELETE(request, context) {
  const resource = await getResource(context);
  if (resource !== 'inventory') {
    return jsonError('METHOD_NOT_ALLOWED', 405);
  }
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !UUID_PATTERN.test(id)) return jsonError('INVALID_INPUT');

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) return jsonError('DELETE_FAILED', 500);
    if (!data) return jsonError('NOT_FOUND', 404);
    return Response.json({ id: data.id });
  } catch {
    console.error('Operations record could not be deleted.');
    return jsonError('DELETE_FAILED', 500);
  }
}
