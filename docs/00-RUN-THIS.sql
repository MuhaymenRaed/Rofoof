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
--    - Special orders become five general products: stickers, brooches, medals,
--      posters and disc medals. You choose if a product comes in two sizes or
--      one. The first time it runs, the sample cards leave; a card you renamed
--      or made yourself stays.
--    - How loud each sound plays, music for special products, and the style of
--      the home page message.
--    - Notifications that reach the phone when the shop is closed.
-- ============================================================================

begin;

-- The right database? ---------------------------------------------------------

do $chk$
begin
  if to_regprocedure('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regclass('public.products') is null
     or to_regclass('public.featured_group_products') is null
     or to_regclass('public.settings') is null then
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

-- 5. Special orders: five general products, in one size or two ----------------------------
--    sizes: 'both'   large and small, each with its own price
--           'large'  one size (for stickers: only the sheet of 30)
--           'small'  for stickers only: just the sheet of 15
--           ''       not chosen yet: stickers and brooches both, the rest one

-- The sample cards leave once, the first time this file runs.
select set_config('rofoof.first_run',
  case when exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'special_products' and column_name = 'sizes')
       then 'no' else 'yes' end, true);

alter table public.special_products
  add column if not exists sizes        text     not null default '' check (sizes in ('', 'both', 'large', 'small')),
  add column if not exists music_url    text     not null default '' check (char_length(music_url) <= 500),
  add column if not exists music_title  text     not null default '' check (char_length(music_title) <= 120),
  add column if not exists music_volume smallint not null default 60 check (music_volume between 5 and 100);

-- Two more kinds: a disc medal, and anything else you make.
alter table public.special_products drop constraint if exists special_products_kind_check;
alter table public.special_products add constraint special_products_kind_check
  check (kind in ('sticker', 'brooch', 'medal', 'poster', 'disc', 'other'));

do $mig$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname, pg_get_constraintdef(c.oid) as def
      from pg_constraint c
     where c.conrelid in ('public.order_items'::regclass, 'public.orders'::regclass)
       and c.contype = 'c'
       and (pg_get_constraintdef(c.oid) like '%custom_kind%' or pg_get_constraintdef(c.oid) like '%custom_type%')
       and pg_get_constraintdef(c.oid) like '%''medal''::%'
       and pg_get_constraintdef(c.oid) not like '%''disc''%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I %s', r.tbl, r.conname,
      regexp_replace(r.def, '''medal''::([a-z ]+)', '''medal''::\1, ''disc''::\1, ''other''::\1'));
  end loop;
end
$mig$;

-- Checkout goes by the product's own sizes instead of by its kind. Reads the live
-- place_order(), changes those lines, and leaves the rest exactly as it is.
do $mig$
declare
  v_fn  regprocedure := 'public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure;
  v_src text := replace(pg_get_functiondef(v_fn), E'\r\n', E'\n');
  v_old text[] := array[
    'if v_sp.kind <> ''brooch'' and not (v_sp.kind = ''medal'' and v_sp.price_small is not null) then',
    'when ''large'' then case v_sp.kind when ''brooch'' then '' — كبير'' else '' — كبيرة'' end',
    'when ''small'' then case v_sp.kind when ''brooch'' then '' — صغير'' else '' — صغيرة'' end'];
  v_new text[] := array[
    'if not (v_sp.sizes = ''both'' or (v_sp.sizes = '''' and (v_sp.kind = ''brooch'' or (v_sp.kind = ''medal'' and v_sp.price_small is not null)))) then',
    'when ''large'' then case when v_sp.kind in (''brooch'', ''poster'') then '' — كبير'' else '' — كبيرة'' end',
    'when ''small'' then case when v_sp.kind in (''brooch'', ''poster'') then '' — صغير'' else '' — صغيرة'' end'];
begin
  for i in 1 .. 3 loop
    if position(v_old[i] in v_src) > 0 then
      v_src := replace(v_src, v_old[i], v_new[i]);
    elsif position(v_new[i] in v_src) = 0 then
      raise exception 'The checkout function is not the one this file was written for. Nothing was changed: send me this message.';
    end if;
  end loop;
  v_src := replace(v_src,
    '-- brooch / medal / poster, priced per piece. Brooches come in two sizes',
    '-- Anything but stickers, priced per piece. A product may come in two sizes');
  v_src := replace(v_src, $o$-- A size means nothing on a medal or a poster, so it is dropped. The one
          -- exception is a medal that still has a small price, from when medals came
          -- in two sizes: a page that offers it must be charged what it shows.$o$,
    $n$-- A product sold in one size has one price, so a size on it is dropped.$n$);
  execute v_src;
end
$mig$;

do $seed$
declare
  k          record;
  v_id       uuid;
  v_price    int;
  v_photo    text;
  v_names    text[] := array['ستكرات أنمي من صورك', 'ستكرات ألعاب من صورك', 'ميدالية بشخصيتك المفضلة',
    'ستكرات بناتية من صورك', 'بروش أنمي من صورتك', 'ستكرات أبطال وأفلام من صورك', 'بوستر من صورتك',
    'ستكرات كرتون من صورك', 'ميدالية بالشعار الذي تختاره', 'ستكرات لتخصصك الجامعي',
    'بروش أبطال وألعاب من صورتك', 'ستكرات لهواياتك واهتماماتك'];
  v_names_en text[] := array['Anime stickers from your pictures', 'Gaming stickers from your pictures',
    'Keyring of your favourite character', 'Girly stickers from your pictures', 'Anime brooch from your picture',
    'Hero and movie stickers from your pictures', 'Poster from your picture', 'Cartoon stickers from your pictures',
    'Keyring of any logo you choose', 'Stickers for your college major', 'Hero and gaming brooch from your picture',
    'Stickers for your hobbies'];
  v_keep     uuid[] := '{}';
begin
  if current_setting('rofoof.first_run', true) is distinct from 'yes' then return; end if;

  for k in
    select * from (values
      (1, 'sticker', 'stickers',     'both',  'ستكرات حسب الطلب',          'Custom stickers',
          'أرسل صورك ونرتبها ستكرات على الورقة.', 'Send your pictures and we lay them out as stickers on the sheet.', 2400),
      (2, 'brooch',  'brooches',     'both',  'بروشات حسب الطلب',          'Custom brooches',
          'بروش دائري بدبوس من الخلف، نطبع عليه صورتك.', 'A round brooch with a pin on the back, printed with your picture.', 1000),
      (3, 'medal',   'medals',       'large', 'ميداليات حسب الطلب',        'Custom medals',
          'ميدالية مفاتيح نصنعها من صورتك.', 'A keyring medal made from your picture.', 3000),
      (4, 'poster',  'posters',      'large', 'بوسترات حسب الطلب',         'Custom posters',
          'أرسل صورتك ونطبعها بوستر.', 'Send your picture and we print it as a poster.', 1000),
      (5, 'disc',    'ps-keychains', 'large', 'ميداليات أقراص حسب الطلب', 'Custom disc medals',
          'ميدالية على شكل علبة قرص لعبة، بالغلاف الذي ترسله.', 'A medal shaped like a game disc case, with the cover you send.', 3000)
    ) as x(n, kind, type_code, sizes, name_ar, name_en, about_ar, about_en, fallback)
  loop
    -- One card of each kind stays and becomes the general one: a card you named
    -- yourself before any sample, then the one you put first.
    select p.id into v_id from public.special_products p
     where p.kind = k.kind and not p.is_deleted
     order by (p.name_ar = any (v_names)), not p.is_active, p.sort_order, p.created_at limit 1;

    if v_id is not null then
      update public.special_products p
         set name_ar = case when p.name_ar = any (v_names) then k.name_ar else p.name_ar end,
             name_en = case when p.name_en = any (v_names_en) then k.name_en else p.name_en end,
             sizes = k.sizes, sort_order = k.n, is_active = true, updated_at = now()
       where p.id = v_id;
    else
      -- What the shop asks for most of that type, and its newest picture.
      select mode() within group (order by p.price) into v_price
        from public.products p
       where p.is_active and not p.is_deleted and p.price > 0 and k.kind <> 'sticker'
         and exists (select 1 from public.product_categories t where t.product_id = p.id and t.category_code = k.type_code);
      select p.images[1] into v_photo
        from public.products p
       where p.is_active and not p.is_deleted
         and p.images[1] like 'https://media.rofoof.net/product-images/%'
         and exists (select 1 from public.product_categories t where t.product_id = p.id and t.category_code = k.type_code)
       order by p.created_at desc limit 1;
      insert into public.special_products
        (kind, name_ar, name_en, description_ar, description_en, samples, price, price_small, waterproof_extra, sizes, sort_order)
      values
        (k.kind, k.name_ar, k.name_en, k.about_ar, k.about_en,
         case when v_photo is null then '{}'::text[] else array[v_photo] end,
         coalesce(v_price, k.fallback), case when k.kind = 'sticker' then 1200 end,
         case when k.kind = 'sticker' then 1000 end, k.sizes, k.n)
      returning id into v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;

  -- The other samples leave. Nothing is erased: they are only marked deleted.
  update public.special_products
     set is_deleted = true, is_active = false, updated_at = now()
   where not is_deleted and not (id = any (v_keep)) and name_ar = any (v_names);
  -- Anything you made yourself stays, after the five.
  update public.special_products set sort_order = sort_order + 10
   where not is_deleted and not (id = any (v_keep));
end
$seed$;

-- 6. How loud each sound plays, and the style of the home message -------------------------
--    60 is how loud everything has played until now.

alter table public.section_styles
  add column if not exists music_volume smallint not null default 60 check (music_volume between 5 and 100),
  add column if not exists intro_volume smallint not null default 60 check (intro_volume between 5 and 100);
alter table public.products
  add column if not exists music_volume smallint not null default 60 check (music_volume between 5 and 100);
-- '' follows the season.
alter table public.settings
  add column if not exists home_note_style text not null default '' check (home_note_style in ('', 'rofoof', 'christmas'));

-- 7. Phones that asked for notifications ----------------------------------------------------
--    One row per phone or computer: the address its browser gave us, and whose
--    account was open on it. Only the server can read or write it.

create table if not exists public.push_subscriptions (
  endpoint   text primary key check (char_length(endpoint) between 20 and 1000 and endpoint ~ '^https://[^[:space:]]+$'),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  -- null = nobody was signed in. A deleted account leaves a guest's phone.
  user_id    uuid references auth.users(id) on delete set null,
  lang       text not null default 'ar' check (lang in ('ar', 'en')),
  -- opened from the home screen, not in a browser tab
  installed  boolean not null default false,
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now()
);
-- The orders placed on it without an account: the ones it is told about.
alter table public.push_subscriptions
  add column if not exists order_codes text[] not null default '{}' check (cardinality(order_codes) <= 10);
create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id) where user_id is not null;
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant all on public.push_subscriptions to service_role;

notify pgrst, 'reload schema';

-- 8. Prove it, then undo the proof ------------------------------------------------------

do $test$
declare
  v_today  date := (now() at time zone 'Asia/Baghdad')::date;
  v_before text;
  v_again  text;
  v_after  text;
  v_rep    jsonb;
  v_url    text := 'https://media.rofoof.net/custom-artwork/probe-w4096.webp';
  v_ids    uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_got    text;
begin
  begin
    insert into public.push_subscriptions (endpoint, p256dh, auth)
    values ('https://fcm.googleapis.com/fcm/send/probe', repeat('B', 87), repeat('a', 22));

    -- One order of every kind, in two sizes where the product has them.
    insert into public.special_products (id, kind, name_ar, price, price_small, sizes) values
      (v_ids[1], 'sticker', 'probe', 5000, 3000, 'both'),
      (v_ids[2], 'brooch',  'probe', 1000,  700, 'both'),
      (v_ids[3], 'medal',   'probe', 2500, 2000, 'both'),
      (v_ids[4], 'poster',  'probe', 4000, 1500, 'large'),
      (v_ids[5], 'disc',    'probe', 3500, null, 'large'),
      (v_ids[6], 'other',   'probe', 6000, null, '');
    perform public.place_order(
      'probe', '07700000000', 'karbala', 'probe', null, null, '[]'::jsonb,
      jsonb_build_array(jsonb_build_object('type', 'special', 'special_id', v_ids[1], 'sheets', jsonb_build_array(
        jsonb_build_object('size', 'large', 'designs', jsonb_build_array(jsonb_build_object('url', v_url, 'copies', 20))),
        jsonb_build_object('size', 'small', 'designs', jsonb_build_array(jsonb_build_object('url', v_url, 'copies', 5))))))
      || (select jsonb_agg(jsonb_build_object('type', 'special', 'special_id', v_ids[g], 'designs', jsonb_build_array(
            jsonb_build_object('url', v_url, 'copies', 2, 'size', 'large'),
            jsonb_build_object('url', v_url, 'copies', 1, 'size', 'small'))) order by g) from generate_series(2, 6) g));
    -- Two large and one small of each: 2 x 1000 + 700, 2 x 2500 + 2000; then
    -- three at one price: 4000, 3500, 6000.
    select string_agg(s.total::text, ',' order by s.request) || ' on ' || sum(s.lines)::text into v_got
      from (select (i.custom_spec->>'request')::int as request, sum(i.unit_price * i.qty) as total, count(*) as lines
              from public.order_items i
             where i.order_id = (select x.order_id from public.order_items x where x.custom_spec->>'special_id' = v_ids[6]::text)
             group by 1) s;
    if v_got is distinct from '8000,2700,7000,12000,10500,18000 on 9' then
      raise exception 'The price check failed: got %. Nothing was changed.', v_got;
    end if;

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

-- What you should see: eight lines that say "ready", then your special products
-- with their prices.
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
  union all
  select 5, 'Special orders in one size or two',
         case when position('v_sp.sizes' in pg_get_functiondef('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure)) > 0
              then 'ready' else 'MISSING' end
  union all
  select 6, 'How loud each sound plays',
         case when (select count(*) from information_schema.columns where table_schema = 'public'
                     and column_name in ('music_volume', 'intro_volume')
                     and table_name in ('section_styles', 'products', 'special_products')) = 4 then 'ready' else 'MISSING' end
  union all
  select 7, 'Style of the home page message',
         case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings'
                     and column_name = 'home_note_style') then 'ready' else 'MISSING' end
  union all
  select 8, 'Phone notifications',
         case when exists (select 1 from information_schema.columns where table_schema = 'public'
                     and table_name = 'push_subscriptions' and column_name = 'order_codes')
               and not has_table_privilege('anon', 'public.push_subscriptions', 'select') then 'ready' else 'MISSING' end
  union all
  select 100 + row_number() over (order by s.sort_order, s.created_at), s.name_ar,
         case when s.kind = 'sticker' and s.sizes <> 'large' and s.sizes <> 'small'
                then 'large sheet ' || s.price || ', small sheet ' || coalesce(s.price_small, s.price)
              when s.sizes = 'both' then 'large ' || s.price || ', small ' || coalesce(s.price_small, s.price)
              else 'one size, ' || s.price end
         || case when coalesce(s.waterproof_extra, 0) > 0 then ', waterproof + ' || s.waterproof_extra else '' end
         || case when s.is_active then '' else ' (hidden)' end
    from public.special_products s where not s.is_deleted
) t
order by n;
