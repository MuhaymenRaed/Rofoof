-- ============================================================================
--  ROFOOF: run this
-- ============================================================================
--  1. Open the rofoof project in Supabase, then SQL Editor, then New query.
--  2. Paste this whole file and press Run.
--  3. A table appears at the bottom. Every line should say "ready".
--
--  Safe to run again, and safe to run before or after the site is updated.
--  If anything goes wrong, nothing is changed.
--
--  WHAT IT ADDS
--    - Far less data used: the shop asks "did anything change?" before it reads
--      its products again.
--    - "Most ordered" counts every sale, not only the first 1,000 lines.
--    - The visitors report for any dates you pick, with sales, provinces,
--      products and buyers.
--    - From now on, which app visitors come from and what kind of phone they
--      use. No names, no numbers.
-- ============================================================================

begin;

-- The right database? ---------------------------------------------------------

do $chk$
begin
  if to_regprocedure('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regclass('public.products') is null
     or to_regclass('public.featured_group_products') is null then
    raise exception 'This is not the rofoof database. Open the rofoof project in Supabase and run it there. Nothing was changed.';
  end if;
  if to_regprocedure('public.special_sizes()') is null
     or to_regprocedure('public.visitor_report(timestamptz,timestamptz)') is null then
    raise exception 'The earlier update file has not been run on this database yet. Nothing was changed.';
  end if;
end
$chk$;

-- 1. Did anything in the shop change? -------------------------------------------
--    A few characters that differ as soon as any row a shopper can see does: an
--    edit, a new product, a sale taking stock. Every version of a row carries
--    the number of the change that wrote it (xmin), so adding those up needs no
--    triggers and adds nothing to a checkout.
--
--    It runs with the visitor's own rights, never more: hidden rows stay hidden,
--    and an offer that starts or ends changes the answer by itself.

create or replace function public.catalog_version()
returns text
language sql
stable
security invoker
set search_path = public
as $fn$
  select md5(string_agg(t.v, '|' order by t.n))
    from (
      select  1 as n, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) as v from public.products
      union all select  2, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.product_items
      union all select  3, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.product_categories
      union all select  4, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.product_subcategories
      union all select  5, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.product_fandoms
      union all select  6, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.product_price_tiers
      union all select  7, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.categories
      union all select  8, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.subcategories
      union all select  9, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.fandoms
      union all select 10, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.offers
      union all select 11, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.custom_pricing
      union all select 12, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.volume_tiers
      union all select 13, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.province_delivery_fees
      union all select 14, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.settings
      union all select 15, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.featured_groups
      union all select 16, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.featured_group_products
      union all select 17, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.special_products
      union all select 18, count(*) || ':' || coalesce(sum(xmin::text::bigint), 0) from public.section_styles
    ) t
$fn$;

revoke all on function public.catalog_version() from public;
grant execute on function public.catalog_version() to anon, authenticated, service_role;

-- 2. Units ordered of each product ------------------------------------------------
--    How many of each thing the shop has sold is its own business: only the
--    server may ask.

create or replace function public.sales_by_product()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $fn$
  select coalesce(jsonb_object_agg(s.product_id, s.units), '{}'::jsonb)
    from (select product_id, sum(qty) as units
            from public.order_items
           where product_id is not null
           group by product_id) s
$fn$;

revoke all on function public.sales_by_product() from public, anon, authenticated;
grant execute on function public.sales_by_product() to service_role;

-- 3. Where a visitor came from, and on what ------------------------------------------
--    Written once, on the first page a visitor opens. Anybody may add a visit,
--    so the columns themselves refuse anything that isn't a short plain word.

alter table public.page_views
  add column if not exists source text check (source ~ '^[a-z0-9.-]{1,60}$'),
  add column if not exists device text check (device in ('android', 'iphone', 'computer'));

-- 4. The report -------------------------------------------------------------------------
--    Everything it shows for a period of whole Baghdad days, both ends included,
--    counted in one go.
--      p_counted: the first day every visitor was counted. Visits from before it
--                 are left out; orders are not.
--    The period is cut to what the shop has: from its first order to today.

create or replace function public.shop_report(p_from date, p_to date, p_counted date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $fn$
declare
  c_tz      constant text := 'Asia/Baghdad';
  v_first   date := (select min(created_at at time zone c_tz)::date from public.orders where not is_deleted);
  v_d1      date := least(greatest(p_from, p_to), (now() at time zone c_tz)::date);
  v_d0      date := least(greatest(least(p_from, p_to), v_first), v_d1);
  v_from    timestamptz := v_d0::timestamp at time zone c_tz;
  v_to      timestamptz := (v_d1 + 1)::timestamp at time zone c_tz;
  v_counted timestamptz := p_counted::timestamp at time zone c_tz;
  v_seen    timestamptz := greatest(v_from, v_counted);
  -- The same length of time just before. While the period is still running, only
  -- as much of it as has passed: a morning is not compared with a whole day.
  v_prev    timestamptz := v_from - (v_to - v_from);
  v_prev_to timestamptz := v_prev + (least(v_to, now()) - v_from);
  -- What one point of the chart stands for.
  v_grain   text := case when v_d1 = v_d0      then 'hour'
                         when v_d1 - v_d0 < 93  then 'day'
                         when v_d1 - v_d0 < 400 then 'week'
                         else 'month' end;
  v_unit    text := case v_grain when 'hour' then 'hour' else 'day' end;
begin
  return (
    with v as materialized (
      select visitor_id, page_path, source, device, created_at at time zone c_tz as ts
        from public.page_views
       where created_at >= v_seen and created_at < v_to
    ),
    o as materialized (
      select id, province_code, is_custom, discount_total, delivery_fee,
             greatest(subtotal - discount_total, 0) as goods,
             right(regexp_replace(customer_phone, '\D', '', 'g'), 10) as phone,
             created_at >= v_seen as counted,
             created_at at time zone c_tz as ts
        from public.orders
       where not is_deleted and created_at >= v_from and created_at < v_to
    ),
    -- Every hour or day of the period, and the point of the chart it falls in.
    -- Weeks are counted back from the last day, so the newest one is whole.
    k as materialized (
      select g as tick,
             case v_grain
               when 'week'  then greatest(v_d0, v_d1 - (v_d1 - g::date) / 7 * 7 - 6)::timestamp
               when 'month' then greatest(v_d0::timestamp, date_trunc('month', g))
               else g
             end as slot
        from generate_series(v_d0::timestamp, v_d1::timestamp + interval '23 hours',
                             case v_grain when 'hour' then interval '1 hour' else interval '1 day' end) g
    ),
    kv as (
      select k.slot, count(distinct v.visitor_id) as visitors, count(*) as visits
        from v join k on k.tick = date_trunc(v_unit, v.ts) group by k.slot
    ),
    ko as (
      select k.slot, count(*) as orders, sum(o.goods) as goods
        from o join k on k.tick = date_trunc(v_unit, o.ts) group by k.slot
    ),
    -- By the clock and by the day of the week (0 = Sunday). Somebody here on
    -- three days counts three times: it is how busy the shop is that matters.
    c as (
      select x.part, x.n, sum(x.visitors) as visitors, sum(x.orders) as orders, sum(x.goods) as goods
        from (
          select 'hour' as part, extract(hour from ts)::int as n, count(distinct (visitor_id, ts::date)) as visitors, 0 as orders, 0 as goods from v group by 2
          union all select 'hour', extract(hour from ts)::int, 0, count(*), sum(goods) from o group by 2
          union all select 'dow',  extract(dow  from ts)::int, count(distinct (visitor_id, ts::date)), 0, 0 from v group by 2
          union all select 'dow',  extract(dow  from ts)::int, 0, count(*), sum(goods) from o group by 2
        ) x
       group by x.part, x.n
    ),
    pg as (
      select page_path, count(distinct visitor_id) as visitors, count(*) as visits
        from v group by page_path order by 2 desc, 3 desc, 1 limit 20
    ),
    pr as (
      select i.product_id, sum(i.qty) as pieces, sum(i.line_total) as goods, count(distinct i.order_id) as orders,
             (array_agg(i.name_ar_snapshot order by o.ts desc))[1] as name_ar,
             (array_agg(i.name_en_snapshot order by o.ts desc))[1] as name_en
        from public.order_items i join o on o.id = i.order_id
       where i.product_id is not null
       group by i.product_id order by 2 desc, 3 desc, 1 limit 10
    ),
    pv as (
      select province_code, count(*) as orders, sum(goods) as goods from o group by province_code
    ),
    -- A buyer is a phone number: most orders are placed without an account.
    b as (
      select o.phone, bool_or(e.phone is not null) as known
        from o
        left join (select distinct right(regexp_replace(customer_phone, '\D', '', 'g'), 10) as phone
                     from public.orders where not is_deleted and created_at < v_from) e on e.phone = o.phone
       group by o.phone
    ),
    a as (
      select user_id, count(*) as n from public.orders
       where not is_deleted and user_id is not null group by user_id
    )
    select jsonb_build_object(
      'first', coalesce(v_first, v_d0),
      'from',  v_d0,
      'to',    v_d1,
      'grain', v_grain,
      'visitors',       (select count(distinct visitor_id) from v),
      'visits',         (select count(*) from v),
      'new_visitors',   (select count(*) from (select distinct visitor_id from v) x
                          where not exists (select 1 from public.page_views e
                                             where e.visitor_id = x.visitor_id and e.created_at < v_seen)),
      -- What the order rate is worked out from: orders placed while visits were counted.
      'counted_orders', (select count(*) from o where counted),
      'orders',         (select count(*) from o),
      'goods',          (select coalesce(sum(goods), 0) from o),
      'discount',       (select coalesce(sum(discount_total), 0) from o),
      'delivery',       (select coalesce(sum(delivery_fee), 0) from o),
      'custom_orders',  (select count(*) from o where is_custom),
      'pieces',         (select coalesce(sum(i.qty), 0) from public.order_items i join o on o.id = i.order_id),
      'buyers',         (select count(*) from b),
      'new_buyers',     (select count(*) from b where not known),
      -- Nothing to compare with when the stretch before was only partly counted,
      -- or began before the shop did.
      'previous', (
        select jsonb_build_object(
          'visitors', case when v_prev >= v_counted then
            (select count(distinct visitor_id) from public.page_views where created_at >= v_prev and created_at < v_prev_to) end,
          'visits', case when v_prev >= v_counted then
            (select count(*) from public.page_views where created_at >= v_prev and created_at < v_prev_to) end,
          'orders', case when v_prev >= v_first::timestamp at time zone c_tz then count(*) end,
          'goods',  case when v_prev >= v_first::timestamp at time zone c_tz then coalesce(sum(greatest(subtotal - discount_total, 0)), 0) end)
          from public.orders
         where not is_deleted and created_at >= v_prev and created_at < v_prev_to),
      'series', (
        select jsonb_agg(jsonb_build_object(
                 'at', to_char(s.slot, 'YYYY-MM-DD"T"HH24'),
                 'visitors', coalesce(kv.visitors, 0), 'visits', coalesce(kv.visits, 0),
                 'orders', coalesce(ko.orders, 0), 'goods', coalesce(ko.goods, 0)) order by s.slot)
          from (select distinct slot from k) s
          left join kv on kv.slot = s.slot
          left join ko on ko.slot = s.slot),
      'hours',    (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'visitors', visitors, 'orders', orders, 'goods', goods) order by n), '[]'::jsonb) from c where part = 'hour'),
      'weekdays', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'visitors', visitors, 'orders', orders, 'goods', goods) order by n), '[]'::jsonb) from c where part = 'dow'),
      'pages',    (select coalesce(jsonb_agg(jsonb_build_object('path', page_path, 'visitors', visitors, 'visits', visits) order by visitors desc, visits desc, page_path), '[]'::jsonb) from pg),
      'sources',  (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'visitors', n) order by n desc, source), '[]'::jsonb)
                     from (select source, count(distinct visitor_id) as n from v where source is not null group by source order by 2 desc, 1 limit 12) x),
      'devices',  (select coalesce(jsonb_agg(jsonb_build_object('name', device, 'visitors', n) order by n desc, device), '[]'::jsonb)
                     from (select device, count(distinct visitor_id) as n from v where device is not null group by device) x),
      'provinces', (select coalesce(jsonb_agg(jsonb_build_object('code', province_code, 'orders', orders, 'goods', goods) order by orders desc, goods desc, province_code), '[]'::jsonb) from pv),
      'products', (select coalesce(jsonb_agg(jsonb_build_object('id', product_id, 'name_ar', name_ar, 'name_en', name_en, 'pieces', pieces, 'orders', orders, 'goods', goods) order by pieces desc, goods desc, product_id), '[]'::jsonb) from pr),
      'clients', jsonb_build_object(
        'total',  (select count(*) from public.profiles),
        'fresh',  (select count(*) from public.profiles where created_at >= v_from and created_at < v_to),
        'buyers', (select count(*) from a),
        'repeat', (select count(*) from a where n > 1)))
  );
end
$fn$;

revoke all on function public.shop_report(date, date, date) from public, anon, authenticated;
grant execute on function public.shop_report(date, date, date) to service_role;

notify pgrst, 'reload schema';

-- 5. Prove it, then undo the proof ------------------------------------------------------

do $test$
declare
  v_today  date := (now() at time zone 'Asia/Baghdad')::date;
  v_before text;
  v_again  text;
  v_after  text;
  v_rep    jsonb;
begin
  begin
    -- Asked as a visitor: the same answer twice, and another one after a change.
    set local role anon;
    v_before := public.catalog_version();
    v_again  := public.catalog_version();
    reset role;
    update public.settings set stat_rating = stat_rating where id is not null;
    set local role anon;
    v_after := public.catalog_version();
    insert into public.page_views (page_path, visitor_id, source, device) values ('/', gen_random_uuid(), 'instagram', 'android');
    reset role;
    if v_before is null or v_before <> v_again or v_before = v_after then
      raise exception 'The change check failed. Nothing was changed.';
    end if;

    if jsonb_typeof(public.sales_by_product()) <> 'object' then
      raise exception 'The sales check failed. Nothing was changed.';
    end if;

    v_rep := public.shop_report(v_today - 29, v_today, v_today);
    if (v_rep->>'visitors')::int < 1
       or (v_rep->'sources'->0->>'name') is null
       or (v_rep->>'orders')::int <> (select coalesce(sum((s->>'orders')::int), 0) from jsonb_array_elements(v_rep->'series') s)
       or (v_rep->>'goods')::bigint <> (select coalesce(sum((s->>'goods')::bigint), 0) from jsonb_array_elements(v_rep->'series') s) then
      raise exception 'The report check failed. Nothing was changed.';
    end if;
    raise exception using errcode = 'P0001', message = 'probe_ok';
  exception when others then
    if sqlerrm <> 'probe_ok' then raise; end if;
  end;
end
$test$;

commit;

-- What you should see: every line "ready".
select part, status from (
  select 1 as n, 'Less data used' as part,
         case when has_function_privilege('anon', 'public.catalog_version()', 'execute') then 'ready' else 'MISSING' end as status
  union all
  select 2, 'Most ordered counts every sale',
         case when to_regprocedure('public.sales_by_product()') is not null then 'ready' else 'MISSING' end
  union all
  select 3, 'Visitors report for any dates',
         case when to_regprocedure('public.shop_report(date,date,date)') is not null then 'ready' else 'MISSING' end
  union all
  select 4, 'Where visitors come from',
         case when (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'page_views'
                     and column_name in ('source', 'device')) = 2 then 'ready' else 'MISSING' end
) t
order by n;
