-- ============================================================================
--  ROFOOF: run this, even if you ran it before
-- ============================================================================
--  1. Open the rofoof project in Supabase, then SQL Editor, then New query.
--  2. Paste this whole file and press Run.
--  3. A table appears at the bottom. Every line should say "ready".
--
--  Safe to run again. If anything goes wrong, nothing is changed.
--
--  WHAT IT ADDS
--    - Special orders: brooches in a large and a small size, each with its own
--      price, and medals in one size. A price per sticker if you want one, and
--      every request kept together in an order.
--    - 12 special-order cards made from photos already in your shop, so the page
--      shows real products. Only added if you have none. Change their names,
--      photos and prices, hide them or delete them from the dashboard.
--    - Section pictures, the short opening sound, and music for a product.
--    - The visitors report. It counts visits; it holds no names or numbers.
-- ============================================================================

begin;

-- The right database? ---------------------------------------------------------

do $chk$
begin
  if to_regprocedure('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.is_artwork_url(text)') is null
     or to_regclass('public.products') is null
     or to_regclass('public.product_categories') is null
     or to_regclass('public.custom_pricing') is null then
    raise exception 'This is not the rofoof database. Open the rofoof project in Supabase and run it there. Nothing was changed.';
  end if;
  if to_regclass('public.special_products') is null or to_regclass('public.section_styles') is null then
    raise exception 'The earlier update file has not been run on this database yet. Nothing was changed.';
  end if;
end
$chk$;

-- 1. New settings -------------------------------------------------------------

-- Added for every sticker on a sheet. 0 = a sheet costs the same however full.
alter table public.special_products
  add column if not exists price_per_sticker int not null default 0
    check (price_per_sticker between 0 and 1000000);

-- cover_url: the picture on the section's card. image_url stays the panel's.
-- intro_*:   the short sound when the site opens (used on the home row).
alter table public.section_styles
  add column if not exists cover_url    text    not null default '' check (char_length(cover_url) <= 500),
  add column if not exists intro_active boolean not null default false,
  add column if not exists intro_url    text    not null default '' check (char_length(intro_url) <= 500),
  add column if not exists intro_title  text    not null default '' check (char_length(intro_title) <= 120);

alter table public.products
  add column if not exists music_url   text not null default '' check (char_length(music_url) <= 500),
  add column if not exists music_title text not null default '' check (char_length(music_title) <= 120);

-- 2. Checkout learns the new prices ---------------------------------------------
--    Reads the live place_order(), swaps the special-order part for the one
--    below, and leaves the rest of the function exactly as it is.

do $mig$
declare
  v_fn     regprocedure := 'public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure;
  v_src    text := replace(pg_get_functiondef(v_fn), E'\r\n', E'\n');
  v_start  text := '-- ---------------------------------------------- special order (docs/';
  v_anchor text := 'if v_ctype not in (''brooch'', ''sticker'', ''poster'') then raise exception ''invalid_type''; end if;';
  v_decl   text := 'v_sp public.special_products%rowtype;';
  v_from   int;
  v_to     int;
  v_block  text := $x$-- ---------------------------------------------- special order (docs/00-RUN-THIS.sql)
      -- A product the admin made, with the customer's designs. Every price here
      -- comes from special_products. The one exception is v_cmanual, a total an
      -- admin named by hand: the check above already refused it from anyone else.
      if v_ctype = 'special' then
        v_sp := null;
        if coalesce(v_cust->>'special_id', '') ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then
          select * into v_sp from public.special_products
           where id = (v_cust->>'special_id')::uuid and is_active and not is_deleted;
        end if;
        if v_sp.id is null then
          raise exception 'special_unavailable:%', coalesce(v_cust->>'special_id', '');
        end if;

        -- Which request of the order this is: its lines are read back together.
        v_sp_req := v_sp_req + 1;
        v_cwaterproof := coalesce((v_cust->>'waterproof')::boolean, false) and v_sp.waterproof_extra is not null;
        v_sp_extra := case when v_cwaterproof then v_sp.waterproof_extra else 0 end;
        v_mdesc := nullif(left(btrim(coalesce(v_cust->>'description', '')), 1000), '');

        if v_sp.kind = 'sticker' then
          -- One order line per sheet: its own designs, its own size, its own price.
          if jsonb_typeof(coalesce(v_cust->'sheets', 'null'::jsonb)) <> 'array'
             or jsonb_array_length(v_cust->'sheets') not between 1 and 20 then
            raise exception 'special_sheets';
          end if;
          v_sp_i := 0;
          v_sp_n := jsonb_array_length(v_cust->'sheets');
          for v_sp_sheet in select * from jsonb_array_elements(v_cust->'sheets') loop
            v_sp_i := v_sp_i + 1;
            v_sp_size := coalesce(v_sp_sheet->>'size', '');
            if v_sp_size not in ('large', 'small') then raise exception 'special_size'; end if;
            v_sp_count := 0;
            v_sp_urls := '{}';
            for v_sp_design in select * from jsonb_array_elements(coalesce(v_sp_sheet->'designs', '[]'::jsonb)) loop
              v_sp_url := v_sp_design->>'url';
              v_sp_copies := coalesce(nullif(v_sp_design->>'copies', '')::int, 1);
              if v_sp_url is null or length(v_sp_url) > 500 or not public.is_artwork_url(v_sp_url) then
                raise exception 'invalid_image_url';
              end if;
              if v_sp_copies not between 1 and 30 then raise exception 'special_copies'; end if;
              v_sp_count := v_sp_count + v_sp_copies;
              v_sp_urls := array_append(v_sp_urls, v_sp_url);
            end loop;
            -- The sheet's own limits.
            if (v_sp_size = 'large' and v_sp_count not between 15 and 30)
               or (v_sp_size = 'small' and v_sp_count not between 5 and 15) then
              raise exception 'special_sheet_count';
            end if;
            -- The paper, plus the price per sticker when the admin set one.
            v_sp_unit := case when v_sp_size = 'large' then v_sp.price
                              else coalesce(v_sp.price_small, v_sp.price) end
                         + v_sp.price_per_sticker * v_sp_count + v_sp_extra;
            v_sp_label := case when v_sp_size = 'large' then 'ورقة كبيرة' else 'ورقة صغيرة' end;
            insert into public.order_items
              (order_id, product_id, name_ar_snapshot, name_en_snapshot,
               unit_price, qty, waterproof, note, manual_total, custom_kind, custom_images, custom_spec)
            values
              (v_order_id, null,
               left(v_sp.name_ar || ' — ' || v_sp_label || ' ' || v_sp_i::text, 200),
               left(coalesce(nullif(v_sp.name_en, ''), v_sp.name_ar) || ' — '
                    || case when v_sp_size = 'large' then 'Large sheet ' else 'Small sheet ' end || v_sp_i::text, 200),
               v_sp_unit, 1, v_cwaterproof,
               case when v_sp_i = 1 then v_mdesc end,
               -- A hand-set total covers the whole request, so its lines share
               -- it, the first ones taking the odd dinars. Null stays null.
               v_cmanual / v_sp_n + case when v_sp_i <= v_cmanual % v_sp_n then 1 else 0 end,
               'sticker', v_sp_urls,
               jsonb_build_object('special_id', v_sp.id, 'kind', 'sticker', 'size', v_sp_size,
                                  'count', v_sp_count, 'sheet', v_sp_i, 'request', v_sp_req,
                                  'designs', v_sp_sheet->'designs'));
            v_all_custom_images := v_all_custom_images || v_sp_urls;
          end loop;
        else
          -- brooch / medal / poster, priced per piece. Brooches come in two sizes
          -- and become one line per size, because each size has its own price.
          if jsonb_typeof(coalesce(v_cust->'designs', 'null'::jsonb)) <> 'array'
             or jsonb_array_length(v_cust->'designs') not between 1 and 100 then
            raise exception 'special_designs';
          end if;
          v_sp_count := 0;
          for v_sp_design in select * from jsonb_array_elements(v_cust->'designs') loop
            v_sp_url := v_sp_design->>'url';
            v_sp_copies := coalesce(nullif(v_sp_design->>'copies', '')::int, 1);
            if v_sp_url is null or length(v_sp_url) > 500 or not public.is_artwork_url(v_sp_url) then
              raise exception 'invalid_image_url';
            end if;
            if v_sp_copies not between 1 and 100 then raise exception 'special_copies'; end if;
            if coalesce(v_sp_design->>'size', 'large') not in ('large', 'small') then
              raise exception 'special_size';
            end if;
            v_sp_count := v_sp_count + v_sp_copies;
          end loop;
          if v_sp_count > 500 then raise exception 'special_copies'; end if;

          -- A size means nothing on a medal or a poster, so it is dropped. The one
          -- exception is a medal that still has a small price, from when medals came
          -- in two sizes: a page that offers it must be charged what it shows.
          if v_sp.kind <> 'brooch' and not (v_sp.kind = 'medal' and v_sp.price_small is not null) then
            v_cust := jsonb_set(v_cust, '{designs}', (
              select jsonb_agg(x.d - 'size' order by x.n)
                from jsonb_array_elements(v_cust->'designs') with ordinality as x(d, n)));
          end if;

          v_sp_i := 0;
          select count(distinct coalesce(x.d->>'size', 'one')) into v_sp_n
            from jsonb_array_elements(v_cust->'designs') as x(d);
          -- 'one' is a piece without a size, sold at the large price: every medal
          -- and poster, and a brooch from a basket filled before it had sizes.
          foreach v_sp_size in array array['large', 'small', 'one'] loop
            select coalesce(sum(coalesce(nullif(x.d->>'copies', '')::int, 1)), 0),
                   array_agg(x.d->>'url' order by x.n), jsonb_agg(x.d order by x.n)
              into v_sp_count, v_sp_urls, v_sp_sheet
              from jsonb_array_elements(v_cust->'designs') with ordinality as x(d, n)
             where coalesce(x.d->>'size', 'one') = v_sp_size;
            continue when v_sp_count = 0;
            v_sp_i := v_sp_i + 1;
            v_sp_unit := case when v_sp_size = 'small' then coalesce(v_sp.price_small, v_sp.price)
                              else v_sp.price end + v_sp_extra;
            v_sp_label := case v_sp_size
              when 'large' then case v_sp.kind when 'brooch' then ' — كبير' else ' — كبيرة' end
              when 'small' then case v_sp.kind when 'brooch' then ' — صغير' else ' — صغيرة' end
              else '' end;
            insert into public.order_items
              (order_id, product_id, name_ar_snapshot, name_en_snapshot,
               unit_price, qty, waterproof, note, manual_total, custom_kind, custom_images, custom_spec)
            values
              (v_order_id, null,
               v_sp.name_ar || v_sp_label,
               coalesce(nullif(v_sp.name_en, ''), v_sp.name_ar)
                 || case v_sp_size when 'large' then ' — Large' when 'small' then ' — Small' else '' end,
               v_sp_unit, v_sp_count, v_cwaterproof,
               case when v_sp_i = 1 then v_mdesc end,
               v_cmanual / v_sp_n + case when v_sp_i <= v_cmanual % v_sp_n then 1 else 0 end,
               v_sp.kind, v_sp_urls,
               jsonb_build_object('special_id', v_sp.id, 'kind', v_sp.kind,
                                  'count', v_sp_count, 'request', v_sp_req, 'designs', v_sp_sheet)
                 || case when v_sp_size = 'one' then '{}'::jsonb else jsonb_build_object('size', v_sp_size) end);
            v_all_custom_images := v_all_custom_images || v_sp_urls;
          end loop;
        end if;

        v_has_real_customs := true;
        if v_first_custom_type is null then v_first_custom_type := v_sp.kind; end if;
        if v_cwaterproof then v_any_custom_waterproof := true; end if;
        continue;
      end if;

      $x$;
begin
  v_from := position(v_start in v_src);
  v_to := position(v_anchor in v_src);
  if v_from = 0 or v_to <= v_from or position(v_decl in v_src) = 0 then
    raise exception 'The checkout function is not the one this file was written for. Nothing was changed: send me this message.';
  end if;
  v_src := left(v_src, v_from - 1) || replace(v_block, E'\r\n', E'\n') || substr(v_src, v_to);
  if position('v_sp_req int := 0;' in v_src) = 0 then
    v_src := replace(v_src, v_decl, v_decl || ' v_sp_req int := 0;');
  end if;
  execute v_src;
end
$mig$;

-- The kinds checkout prices by size. The dashboard asks before it saves a small
-- price for a brooch, so a price is never shown that checkout wouldn't charge.
create or replace function public.special_sizes()
returns text[]
language sql
immutable
set search_path = public
as $fn$ select array['sticker', 'brooch'] $fn$;

revoke all on function public.special_sizes() from public, anon;
grant execute on function public.special_sizes() to authenticated, service_role;

-- The sample medals said "choose its size". A text you have edited stays as you
-- wrote it.
update public.special_products set description_ar = 'ميدالية مفاتيح نصنعها من الصورة التي ترسلها.'
 where kind = 'medal' and description_ar = 'ميدالية مفاتيح نصنعها من الصورة التي ترسلها. اختر حجمها: كبيرة أو صغيرة.';
update public.special_products set description_en = 'A keyring made from the picture you send.'
 where kind = 'medal' and description_en = 'A keyring made from the picture you send. Choose its size: large or small.';

-- 3. Visits ---------------------------------------------------------------------
--    Anyone may add a visit; nobody but the dashboard can read them.

create table if not exists public.page_views (
  id         uuid primary key default gen_random_uuid(),
  page_path  text not null,
  visitor_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.page_views enable row level security;

do $mig$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.page_views'::regclass and conname = 'page_views_path_shape') then
    alter table public.page_views add constraint page_views_path_shape
      check (page_path like '/%' and length(page_path) between 1 and 200) not valid;
  end if;
end
$mig$;

drop policy if exists page_views_insert on public.page_views;
create policy page_views_insert on public.page_views
  for insert to anon, authenticated with check (true);
grant insert on public.page_views to anon, authenticated;
grant all    on public.page_views to service_role;

create index if not exists page_views_created_at_idx on public.page_views (created_at desc);
create index if not exists page_views_visitor_idx    on public.page_views (visitor_id, created_at);

-- Everything the report shows, counted in one go. Days and hours are Baghdad's.
create or replace function public.visitor_report(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $fn$
  with v as materialized (
    select visitor_id, page_path,
           (created_at at time zone 'Asia/Baghdad')::date as day,
           extract(hour from created_at at time zone 'Asia/Baghdad')::int as hour
      from public.page_views
     where created_at >= p_from and created_at < p_to
  ),
  o as materialized (
    select (created_at at time zone 'Asia/Baghdad')::date as day
      from public.orders
     where not is_deleted and created_at >= p_from and created_at < p_to
  ),
  d as (
    select g::date as day
      from generate_series(
             (p_from at time zone 'Asia/Baghdad')::date::timestamp,
             ((p_to - interval '1 microsecond') at time zone 'Asia/Baghdad')::date::timestamp,
             interval '1 day') g
  ),
  vd as (select day, count(distinct visitor_id) as visitors, count(*) as visits from v group by day),
  od as (select day, count(*) as orders from o group by day),
  h  as (select hour, count(*) as visits from v group by hour),
  p  as (select page_path, count(distinct visitor_id) as visitors, count(*) as visits
           from v group by page_path order by 2 desc, 3 desc, 1 limit 12),
  b  as (select user_id, count(*) as n from public.orders
          where not is_deleted and user_id is not null group by user_id)
  select jsonb_build_object(
    'visitors',     (select count(distinct visitor_id) from v),
    'visits',       (select count(*) from v),
    'new_visitors', (select count(*) from (select distinct visitor_id from v) x
                      where not exists (select 1 from public.page_views e
                                         where e.visitor_id = x.visitor_id and e.created_at < p_from)),
    'orders',       (select count(*) from o),
    'previous', jsonb_build_object(
      'visitors', (select count(distinct visitor_id) from public.page_views
                    where created_at >= p_from - (p_to - p_from) and created_at < p_from),
      'visits',   (select count(*) from public.page_views
                    where created_at >= p_from - (p_to - p_from) and created_at < p_from),
      'orders',   (select count(*) from public.orders
                    where not is_deleted and created_at >= p_from - (p_to - p_from) and created_at < p_from)),
    'days', (select coalesce(jsonb_agg(jsonb_build_object(
               'day', to_char(d.day, 'YYYY-MM-DD'),
               'visitors', coalesce(vd.visitors, 0),
               'visits', coalesce(vd.visits, 0),
               'orders', coalesce(od.orders, 0)) order by d.day), '[]'::jsonb)
               from d left join vd on vd.day = d.day left join od on od.day = d.day),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', hour, 'visits', visits) order by hour), '[]'::jsonb) from h),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', page_path, 'visitors', visitors, 'visits', visits)
                                        order by visitors desc, visits desc, page_path), '[]'::jsonb) from p),
    'clients', jsonb_build_object(
      'total',  (select count(*) from public.profiles),
      'fresh',  (select count(*) from public.profiles where created_at >= p_from and created_at < p_to),
      'buyers', (select count(*) from b),
      'repeat', (select count(*) from b where n > 1)))
$fn$;

revoke all on function public.visitor_report(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.visitor_report(timestamptz, timestamptz) to service_role;

-- 4. The first special-order cards ----------------------------------------------
--    From the shop's own photos, at the prices its custom orders have today: a
--    full sheet costs what its stickers cost now, a medal what most medals cost.
--    Skipped as soon as the table has ever held a product.

do $seed$
declare
  c         record;
  v_photos  text[];
  v_sticker int := coalesce((select unit_price from public.custom_pricing where kind = 'sticker'), 80);
  v_brooch  int := coalesce((select unit_price from public.custom_pricing where kind = 'brooch'), 1000);
  v_poster  int := coalesce((select unit_price from public.custom_pricing where kind = 'poster'), 1000);
  v_poster_wp int := (select nullif(waterproof_extra, 0) from public.custom_pricing where kind = 'poster');
  v_brooch_wp int := (select nullif(waterproof_extra, 0) from public.custom_pricing where kind = 'brooch');
  v_medal   int := coalesce((
    select mode() within group (order by p.price)
      from public.products p join public.product_categories pc on pc.product_id = p.id
     where pc.category_code = 'medals' and p.is_active and not p.is_deleted and p.price > 0), 3000);
begin
  if exists (select 1 from public.special_products) then return; end if;

  for c in
    select * from (values
      ( 1, 'sticker', 'stickers', array['anmie'],                          'ستكرات أنمي من صورك',            'Anime stickers from your pictures'),
      ( 2, 'sticker', 'stickers', array['gaming'],                         'ستكرات ألعاب من صورك',           'Gaming stickers from your pictures'),
      ( 3, 'medal',   'medals',   array['gaming'],                         'ميدالية بشخصيتك المفضلة',        'Keyring of your favourite character'),
      ( 4, 'sticker', 'stickers', array['girly'],                          'ستكرات بناتية من صورك',          'Girly stickers from your pictures'),
      ( 5, 'brooch',  'brooches', array['anmie', 'girly', 'cartoons'],     'بروش أنمي من صورتك',             'Anime brooch from your picture'),
      ( 6, 'sticker', 'stickers', array['super-heros', 'movies-and-shows'], 'ستكرات أبطال وأفلام من صورك',   'Hero and movie stickers from your pictures'),
      ( 7, 'poster',  'posters',  array['super-heros', 'cartoons'],        'بوستر من صورتك',                 'Poster from your picture'),
      ( 8, 'sticker', 'stickers', array['cartoons'],                       'ستكرات كرتون من صورك',           'Cartoon stickers from your pictures'),
      ( 9, 'medal',   'medals',   array['super-heros', 'movies-and-shows'], 'ميدالية بالشعار الذي تختاره',   'Keyring of any logo you choose'),
      (10, 'sticker', 'stickers', array['college'],                        'ستكرات لتخصصك الجامعي',          'Stickers for your college major'),
      (11, 'brooch',  'brooches', array['super-heros', 'movies-and-shows', 'gaming'], 'بروش أبطال وألعاب من صورتك', 'Hero and gaming brooch from your picture'),
      (12, 'sticker', 'stickers', array['interests', 'football'],          'ستكرات لهواياتك واهتماماتك',     'Stickers for your hobbies')
    ) as x(n, kind, type_code, themes, name_ar, name_en)
  loop
    -- Up to four covers, one per product: the ones that belong to this theme and
    -- to the fewest others first, so two cards don't open on the same photo.
    select array_agg(s.photo order by s.others, s.created_at desc) into v_photos
      from (
        select p.images[1] as photo, p.created_at,
               (select count(*) from public.product_categories a where a.product_id = p.id) as others
          from public.products p
         where p.is_active and not p.is_deleted
           and p.images[1] like 'https://media.rofoof.net/product-images/%'
           and exists (select 1 from public.product_categories t where t.product_id = p.id and t.category_code = c.type_code)
           and exists (select 1 from public.product_categories t where t.product_id = p.id and t.category_code = any (c.themes))
         order by 3, 2 desc
         limit 4
      ) s;
    continue when v_photos is null;

    insert into public.special_products
      (kind, name_ar, name_en, description_ar, description_en, samples, category_codes,
       price, price_small, price_per_sticker, waterproof_extra, sort_order)
    values (
      c.kind, c.name_ar, c.name_en,
      case c.kind
        when 'sticker' then 'أرسل صورك ونرتبها ستكرات على الورقة. الورقة الكبيرة تسع 30 ستكر، والصغيرة 15.'
        when 'brooch'  then 'بروش دائري بدبوس من الخلف، نطبع عليه الصورة التي ترسلها.'
        when 'medal'   then 'ميدالية مفاتيح نصنعها من الصورة التي ترسلها.'
        else                'أرسل صورتك ونطبعها بوستر.'
      end,
      case c.kind
        when 'sticker' then 'Send your pictures and we lay them out as stickers on the sheet. A large sheet holds 30, a small one 15.'
        when 'brooch'  then 'A round brooch with a pin on the back, printed with the picture you send.'
        when 'medal'   then 'A keyring made from the picture you send.'
        else                'Send your picture and we print it as a poster.'
      end,
      v_photos, c.themes,
      case c.kind when 'sticker' then v_sticker * 30 when 'brooch' then v_brooch when 'medal' then v_medal else v_poster end,
      case c.kind when 'sticker' then v_sticker * 15 end,
      0,
      case c.kind when 'sticker' then 1000 when 'brooch' then v_brooch_wp when 'poster' then v_poster_wp end,
      c.n);
  end loop;
end
$seed$;

notify pgrst, 'reload schema';

-- 5. Prove it, then undo the proof ------------------------------------------------
--    Places one order of every kind, checks each price, and takes it all back.

do $test$
declare
  v_url  text := 'https://media.rofoof.net/custom-artwork/probe-w4096.webp';
  v_ids  uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_order uuid;
  v_got  text;
  v_want text := '10500,3700,7500,8000 on 7';
  v_rep  jsonb;
begin
  begin
    insert into public.special_products (id, kind, name_ar, price, price_small, price_per_sticker) values
      (v_ids[1], 'sticker', 'probe', 5000, 3000, 100),
      (v_ids[2], 'brooch',  'probe', 1000, 700, 0),
      (v_ids[3], 'medal',   'probe', 2500, null, 0),
      (v_ids[4], 'poster',  'probe', 4000, null, 0);

    perform public.place_order(
      'probe', '07700000000', 'karbala', 'probe', null, null, '[]'::jsonb,
      jsonb_build_array(
        jsonb_build_object('type', 'special', 'special_id', v_ids[1], 'sheets', jsonb_build_array(
          jsonb_build_object('size', 'large', 'designs', jsonb_build_array(jsonb_build_object('url', v_url, 'copies', 20))),
          jsonb_build_object('size', 'small', 'designs', jsonb_build_array(jsonb_build_object('url', v_url, 'copies', 5))))),
        jsonb_build_object('type', 'special', 'special_id', v_ids[2], 'designs', jsonb_build_array(
          jsonb_build_object('url', v_url, 'copies', 1, 'size', 'small'),
          jsonb_build_object('url', v_url, 'copies', 2, 'size', 'large'),
          jsonb_build_object('url', v_url, 'copies', 1))),
        jsonb_build_object('type', 'special', 'special_id', v_ids[3], 'designs', jsonb_build_array(
          jsonb_build_object('url', v_url, 'copies', 2, 'size', 'large'),
          jsonb_build_object('url', v_url, 'copies', 1))),
        jsonb_build_object('type', 'special', 'special_id', v_ids[4], 'designs', jsonb_build_array(
          jsonb_build_object('url', v_url, 'copies', 2)))));

    select i.order_id into v_order from public.order_items i
     where i.custom_spec->>'special_id' = v_ids[3]::text;
    -- A sheet of 20 at 5000 + 100 each and one of 5 at 3000 + 100 each; brooches:
    -- 2 large, 1 small, 1 without a size; 3 medals; 2 posters.
    select string_agg(s.total::text, ',' order by s.request) || ' on ' || sum(s.lines)::text into v_got
      from (select (i.custom_spec->>'request')::int as request, sum(i.unit_price * i.qty) as total, count(*) as lines
              from public.order_items i where i.order_id = v_order group by 1) s;
    if v_got is distinct from v_want then
      raise exception 'The price check failed: got %, expected %. Nothing was changed.', v_got, v_want;
    end if;

    v_rep := public.visitor_report(now() - interval '6 days', now());
    if jsonb_array_length(v_rep->'days') not between 6 and 8 or v_rep->'clients'->>'total' is null then
      raise exception 'The visitors report check failed. Nothing was changed.';
    end if;
    raise exception using errcode = 'P0001', message = 'probe_ok';
  exception when others then
    if sqlerrm <> 'probe_ok' then raise; end if;
  end;
end
$test$;

commit;

-- What you should see: every line "ready", then your special-order cards with
-- their prices.
select part, status from (
  select 1 as grp, 1 as n, 'Special orders: large and small brooches, price per sticker' as part,
         case when position('v_sp.price_per_sticker' in pg_get_functiondef('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure)) > 0
               and to_regprocedure('public.special_sizes()') is not null
              then 'ready' else 'MISSING' end as status
  union all
  select 1, 2, 'Section pictures and the opening sound',
         case when (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'section_styles'
                     and column_name in ('cover_url', 'intro_active', 'intro_url', 'intro_title')) = 4 then 'ready' else 'MISSING' end
  union all
  select 1, 3, 'Music for a product',
         case when (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'products'
                     and column_name in ('music_url', 'music_title')) = 2 then 'ready' else 'MISSING' end
  union all
  select 1, 4, 'Visitors report',
         case when to_regprocedure('public.visitor_report(timestamptz,timestamptz)') is not null
               and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'page_views' and policyname = 'page_views_insert')
              then 'ready' else 'MISSING' end
  union all
  select 2, s.sort_order, s.name_ar,
         case s.kind
           when 'sticker' then 'large sheet ' || s.price || ', small sheet ' || coalesce(s.price_small, s.price)
                               || case when s.price_per_sticker > 0 then ', + ' || s.price_per_sticker || ' per sticker' else '' end
           when 'brooch'  then 'large ' || s.price || ', small ' || coalesce(s.price_small, s.price)
           else s.price::text
         end
         || case when coalesce(s.waterproof_extra, 0) > 0 then ', waterproof + ' || s.waterproof_extra else '' end
         || case when s.is_active then '' else ' (hidden)' end
    from public.special_products s where not s.is_deleted
) t
order by grp, n;
