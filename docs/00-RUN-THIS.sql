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
--    - Products in two sizes, large and small, with a price for the small one.
--      The first time it runs, every brooch gets two sizes. After that it is
--      your choice, on each product's page in the dashboard.
--    - Disc orders by name: the game, the device, notes, and pictures only if
--      the customer has any.
-- ============================================================================

begin;

-- The right database? ---------------------------------------------------------

do $chk$
begin
  if to_regprocedure('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)') is null
     or to_regprocedure('public.is_artwork_url(text)') is null
     or to_regclass('public.products') is null
     or to_regclass('public.product_categories') is null then
    raise exception 'This is not the rofoof database. Open the rofoof project in Supabase and run it there. Nothing was changed.';
  end if;
  if to_regprocedure('public.catalog_version()') is null then
    raise exception 'The earlier update file has not been run on this database yet. Nothing was changed.';
  end if;
end
$chk$;

-- 1. Two sizes -----------------------------------------------------------------
--    price is the large one's. price_small empty = the small one costs the same.

select set_config('rofoof.first_run',
  case when exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'products' and column_name = 'two_sizes')
       then 'no' else 'yes' end, true);

alter table public.products
  add column if not exists two_sizes   boolean not null default false,
  add column if not exists price_small int check (price_small >= 0);

-- Every brooch, once. Run again later, this leaves your own choices alone.
update public.products p
   set two_sizes = true
 where current_setting('rofoof.first_run', true) = 'yes'
   and not p.is_deleted
   and (p.category_code = 'brooches'
        or exists (select 1 from public.product_categories c
                    where c.product_id = p.id and c.category_code = 'brooches'));

-- The disc product said "the cover you send". Now the customer writes a name instead.
-- Only the text it came with is changed, never one you wrote yourself.
update public.special_products
   set description_ar = 'ميدالية على شكل علبة قرص لعبة. اكتب اسم اللعبة والجهاز ونحن نصمم الغلاف.',
       description_en = 'A medal shaped like a game disc case. Name the game and the device, and we design the cover.'
 where kind = 'disc'
   and description_ar = 'ميدالية على شكل علبة قرص لعبة، بالغلاف الذي ترسله.';

-- 2. Checkout ------------------------------------------------------------------
--    Reads the live place_order(), changes these places, and leaves the rest
--    exactly as it is.

do $mig$
declare
  v_fn  regprocedure := 'public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure;
  v_src text := replace(pg_get_functiondef(v_fn), E'\r\n', E'\n');
  v_old text[] := array[
$o$  v_sp public.special_products%rowtype; v_sp_req int := 0;
$o$,
$o$    else
      v_unit := coalesce(v_pi.price, v_prod.price);
    end if;
$o$,
$o$       waterproof, custom_image_url, note)
    values
      (v_order_id, v_prod.id, v_item_id, v_prod.name_ar, v_prod.name_en,
       v_pi.name_ar, v_pi.name_en, v_unit, v_qty, v_free,
       v_waterproof, v_custom, nullif(btrim(coalesce(v_item->>'note', '')), ''));
$o$,
$o$            if v_sp_url is null or length(v_sp_url) > 500 or not public.is_artwork_url(v_sp_url) then
              raise exception 'invalid_image_url';
            end if;
            if v_sp_copies not between 1 and 100 then raise exception 'special_copies'; end if;
$o$,
$o$            continue when v_sp_count = 0;
$o$];
  v_new text[] := array[
$n$  v_sp public.special_products%rowtype; v_sp_req int := 0;
  v_size text; -- large or small, null on a product sold in one size
$n$,
$n$    else
      v_unit := coalesce(v_pi.price, v_prod.price);
    end if;

    -- Two sizes: a line that names none is large, and a size on a product sold
    -- in one is dropped. The small price is one for every design; by-count and
    -- tiered products keep the price of the count. Mirrors lib/pricing.ts.
    v_size := case when not v_prod.two_sizes then null
                   when v_item->>'size' = 'small' then 'small' else 'large' end;
    if v_size = 'small' and v_prod.price_small is not null and v_prod.kind <> 'tiered'
       and not (coalesce(v_prod.volume_priced, false) and v_volume_unit is not null) then
      v_unit := v_prod.price_small;
    end if;
$n$,
$n$       waterproof, custom_image_url, note, custom_spec)
    values
      (v_order_id, v_prod.id, v_item_id, v_prod.name_ar, v_prod.name_en,
       v_pi.name_ar, v_pi.name_en, v_unit, v_qty, v_free,
       v_waterproof, v_custom, nullif(btrim(coalesce(v_item->>'note', '')), ''),
       case when v_size is not null then jsonb_build_object('size', v_size) end);
$n$,
$n$            if v_sp.kind = 'disc' and btrim(coalesce(v_sp_design->>'title', '')) <> '' then
              -- A disc is ordered by name. Its pictures only help, so there may
              -- be none, but each one has to be ours. They come in pictures only:
              -- a url beside the name would get past the check on them.
              if v_sp_design ? 'url' then raise exception 'invalid_image_url'; end if;
              if length(v_sp_design->>'title') > 120 or length(coalesce(v_sp_design->>'device', '')) > 60
                 or jsonb_typeof(coalesce(v_sp_design->'pictures', '[]'::jsonb)) <> 'array' then
                raise exception 'special_designs';
              end if;
              if jsonb_array_length(coalesce(v_sp_design->'pictures', '[]'::jsonb)) > 10 then
                raise exception 'special_designs';
              end if;
              if exists (select 1 from jsonb_array_elements_text(coalesce(v_sp_design->'pictures', '[]'::jsonb)) as p(url)
                          where not coalesce(public.is_artwork_url(p.url), false)) then
                raise exception 'invalid_image_url';
              end if;
            elsif v_sp_url is null or length(v_sp_url) > 500 or not public.is_artwork_url(v_sp_url) then
              raise exception 'invalid_image_url';
            end if;
            if v_sp_copies not between 1 and 100 then raise exception 'special_copies'; end if;
$n$,
$n$            continue when v_sp_count = 0;
            if v_sp.kind = 'disc' then
              v_sp_urls := array(
                select p.url
                  from jsonb_array_elements(v_sp_sheet) with ordinality as x(d, n)
                 cross join lateral (
                   select x.d->>'url' as url, 0::bigint as m
                   union all
                   select e.url, e.m from jsonb_array_elements_text(coalesce(x.d->'pictures', '[]'::jsonb)) with ordinality as e(url, m)
                 ) p
                 where p.url is not null order by x.n, p.m);
            end if;
$n$];
begin
  for i in 1 .. array_length(v_old, 1) loop
    -- A file pasted from Windows brings its own line ends.
    v_old[i] := replace(v_old[i], E'\r\n', E'\n');
    v_new[i] := replace(v_new[i], E'\r\n', E'\n');
    if position(v_new[i] in v_src) > 0 then continue; end if;
    if length(v_src) - length(replace(v_src, v_old[i], '')) <> length(v_old[i]) then
      raise exception 'The checkout function is not the one this file was written for (place %). Nothing was changed: send me this message.', i;
    end if;
    v_src := replace(v_src, v_old[i], v_new[i]);
  end loop;
  execute v_src;
end
$mig$;

notify pgrst, 'reload schema';

-- 3. Prove it, then undo the proof ---------------------------------------------

do $test$
declare
  v_url  text := 'https://media.rofoof.net/custom-artwork/probe-w4096.webp';
  v_disc uuid := gen_random_uuid();
  v_prod text;
  v_got  text;
  v_no   text;
begin
  begin
    insert into public.special_products (id, kind, name_ar, price, sizes) values (v_disc, 'disc', 'probe', 4000, 'large');
    -- Any product of the shop, made plain for a moment.
    select p.id into v_prod from public.products p
     where p.is_active and not p.is_deleted and p.kind <> 'tiered' order by p.id limit 1;
    if v_prod is null then raise exception 'There are no products to check with. Nothing was changed.'; end if;
    update public.offers set active = false where kind in ('flash', 'bundle');
    update public.products
       set two_sizes = true, price = 1000, price_small = 700, stock = 9, volume_priced = false,
           discount_percent = 0, discount_fixed = 0
     where id = v_prod;

    perform public.place_order(
      'probe', '07700000000', 'karbala', 'probe', null, null,
      jsonb_build_array(
        jsonb_build_object('product_id', v_prod, 'qty', 2, 'size', 'large'),
        jsonb_build_object('product_id', v_prod, 'qty', 1, 'size', 'small'),
        jsonb_build_object('product_id', v_prod, 'qty', 1)),
      jsonb_build_array(
        jsonb_build_object('type', 'special', 'special_id', v_disc, 'designs', jsonb_build_array(
          jsonb_build_object('title', 'God of War 2', 'device', 'PS2', 'copies', 2))),
        jsonb_build_object('type', 'special', 'special_id', v_disc, 'designs', jsonb_build_array(
          jsonb_build_object('title', 'God of War 3', 'device', '', 'copies', 1, 'pictures', jsonb_build_array(v_url, v_url))))));

    select string_agg(concat_ws(' ', i.custom_spec->>'size', i.custom_spec->'designs'->0->>'title',
                                i.unit_price * i.qty, cardinality(i.custom_images)), ', '
                      order by i.custom_kind nulls first, i.unit_price * i.qty, i.custom_spec->>'size')
      into v_got
      from public.order_items i
     where i.order_id = (select x.order_id from public.order_items x where x.custom_spec->>'special_id' = v_disc::text limit 1);
    if replace(v_got, ' 0', '') is distinct from
       'small 700, large 1000, large 2000, God of War 3 4000 2, God of War 2 8000' then
      raise exception 'The order check failed: got %. Nothing was changed.', v_got;
    end if;

    -- A picture from anywhere else is still refused.
    begin
      perform public.place_order('probe', '07700000000', 'karbala', 'probe', null, null, '[]'::jsonb,
        jsonb_build_array(jsonb_build_object('type', 'special', 'special_id', v_disc, 'designs', jsonb_build_array(
          jsonb_build_object('title', 'x', 'pictures', jsonb_build_array('https://example.com/x.webp'))))));
      v_no := 'accepted';
    exception when others then v_no := sqlerrm;
    end;
    if v_no <> 'invalid_image_url' then
      raise exception 'The picture check failed: %. Nothing was changed.', v_no;
    end if;
    raise exception using errcode = 'P0001', message = 'probe_ok';
  exception when others then
    if sqlerrm <> 'probe_ok' then raise; end if;
  end;
end
$test$;

commit;

-- What you should see: two lines that say "ready", then your products in two sizes.
select part, status from (
  select 1 as n, 'Products in two sizes' as part,
         case when position('v_size' in pg_get_functiondef('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure)) > 0
              then 'ready' else 'MISSING' end as status
  union all
  select 2, 'Disc orders by name',
         case when position('A disc is ordered by name' in pg_get_functiondef('public.place_order(text,text,text,text,text,text,jsonb,jsonb,text)'::regprocedure)) > 0
              then 'ready' else 'MISSING' end
  union all
  select 100 + row_number() over (order by p.name_ar), p.name_ar,
         'large and small' || case when p.price_small is null then ', same price' else ', small ' || p.price_small end
    from public.products p where p.two_sizes and not p.is_deleted
) t
order by n;
