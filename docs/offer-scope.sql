-- ============================================================================
--  Offer scope — one offer for the whole shop, or for a whole category
-- ============================================================================
--
--  WHY
--  Until now a flash sale or a "buy X get Y" offer named exactly one product
--  (offers.product_id). A Christmas "20% off everything" meant one offer per
--  product, a hundred rows to scroll, and a hundred switches to turn back off.
--
--  This adds a SCOPE to flash and bundle offers:
--
--    scope = 'product'   the original one-product offer (every existing row)
--    scope = 'category'  every product in offers.category_code, including
--                        products added to that category later
--    scope = 'all'       the whole catalogue
--
--  WHAT IT CHANGES
--    1. offers.scope and offers.category_code (new columns, defaults keep every
--       existing offer exactly as it is).
--    2. The CHECK that requires product_id on flash/bundle offers now requires
--       it only when scope = 'product'. Rewritten from the LIVE definition, not
--       retyped, so nothing else in it moves.
--    3. public.offer_applies(offer, product): the one place that knows whether
--       an offer covers a product. lib/pricing.ts offerCovers() mirrors it.
--    4. place_order() (and any other function with the same lookup) is patched
--       in place to ask offer_applies() instead of comparing product ids. Same
--       technique as docs/artwork-urls-r2.sql: the live definition is read with
--       pg_get_functiondef() and only the lookup is replaced.
--
--  The app is deployed AHEAD of this file and survives it missing: it reads
--  offers without the new columns, and creating a category/all offer reports
--  "run docs/offer-scope.sql" instead of saving half an offer.
--
--  Run once, by hand, in the Supabase SQL editor. Safe to re-run.
-- ============================================================================

begin;

-- 1. Columns -----------------------------------------------------------------

alter table public.offers
  add column if not exists scope text not null default 'product',
  add column if not exists category_code text;

alter table public.offers drop constraint if exists offers_scope_check;
alter table public.offers add constraint offers_scope_check check (
  scope in ('product', 'category', 'all')
  and (scope <> 'category' or category_code is not null)
  -- Cart-level offers (cart_percent, cart_delivery) are about the basket, not
  -- about products; a scope on them would mean nothing.
  and (scope = 'product' or kind::text in ('flash', 'bundle'))
);

comment on column public.offers.scope is
  'product | category | all — which products a flash/bundle offer covers. See public.offer_applies().';
comment on column public.offers.category_code is
  'The category a scope=category offer covers (categories.code).';

-- 2. Relax "flash/bundle need a product_id" to scope = 'product' only ----------

do $mig$
declare
  r         record;
  v_new     text;
  v_relaxed int := 0;
begin
  for r in
    select c.conname, pg_get_constraintdef(c.oid) as def
      from pg_constraint c
     where c.conrelid = 'public.offers'::regclass
       and c.contype = 'c'
       and c.conname <> 'offers_scope_check'
       and pg_get_constraintdef(c.oid) like '%product_id IS NOT NULL%'
       -- already relaxed on an earlier run
       and pg_get_constraintdef(c.oid) not like '%scope%'
  loop
    v_new := replace(
      r.def,
      'product_id IS NOT NULL',
      '(product_id IS NOT NULL OR scope <> ''product''::text)'
    );
    execute format('alter table public.offers drop constraint %I', r.conname);
    -- NOT VALID: existing rows were valid under the stricter rule, so they are
    -- valid under this one; no need to re-scan the table.
    execute format('alter table public.offers add constraint %I %s not valid', r.conname, v_new);
    v_relaxed := v_relaxed + 1;
    raise notice 'relaxed %: %', r.conname, v_new;
  end loop;
  raise notice '% constraint(s) relaxed', v_relaxed;
end
$mig$;

-- 3. The helper ----------------------------------------------------------------
--
--  "category" uses the product's product_categories rows, or its legacy
--  products.category_code when it has none. That either/or is exactly how
--  mapProduct() builds Product.categories in the app, so the price a shopper is
--  shown and the price place_order() charges can't disagree about which
--  products are in a category.

create or replace function public.offer_applies(o public.offers, p public.products)
returns boolean
language sql
stable
set search_path = public
as $fn$
  select case coalesce(o.scope, 'product')
    when 'all' then true
    when 'category' then
      o.category_code is not null
      and (
        exists (
          select 1 from public.product_categories pc
           where pc.product_id = p.id and pc.category_code = o.category_code
        )
        or (
          p.category_code = o.category_code
          and not exists (select 1 from public.product_categories pc where pc.product_id = p.id)
        )
      )
    else o.product_id = p.id
  end
$fn$;

comment on function public.offer_applies(public.offers, public.products) is
  'Whether a flash/bundle offer covers a product, by its scope. Mirrored by offerCovers() in lib/pricing.ts.';

-- 4. Point the pricing functions at it -------------------------------------------

do $mig$
declare
  r         record;
  v_src     text;
  v_patched int := 0;
begin
  for r in
    select p.oid::regprocedure as fn
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prosrc like '%o.product_id = v_prod.id%'
  loop
    v_src := pg_get_functiondef(r.fn);
    execute replace(v_src, 'o.product_id = v_prod.id', 'public.offer_applies(o, v_prod)');
    v_patched := v_patched + 1;
    raise notice 'patched %', r.fn;
  end loop;

  if not exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'place_order'
       and p.prosrc like '%offer_applies(o, v_prod)%'
  ) then
    -- Neither shape found: place_order has changed under this migration. Stop
    -- (the whole file rolls back) rather than leave checkout charging full
    -- price for offers the storefront advertises.
    raise exception 'place_order has no offer lookup to patch — review by hand';
  end if;

  raise notice 'done: % function(s) patched', v_patched;
end
$mig$;

-- 5. Prove it: a scoped offer of each kind must now be accepted ----------------
--
--  Inserted inside a sub-transaction and always rolled back. If any CHECK still
--  refuses them, the whole migration rolls back with the reason, instead of the
--  admin finding out from an error in the dashboard.

do $mig$
begin
  begin
    insert into public.offers (kind, title_ar, title_en, scope, percent, ends_at, active, is_deleted)
    values ('flash', 'probe', 'probe', 'all', 10, now() + interval '1 hour', false, true);
    insert into public.offers (kind, title_ar, title_en, scope, category_code, buy_qty, free_qty, active, is_deleted)
    values ('bundle', 'probe', 'probe', 'category', 'probe', 2, 1, false, true);
    raise exception using errcode = 'P0001', message = 'probe_ok';
  exception when others then
    if sqlerrm = 'probe_ok' then
      raise notice 'scoped flash and bundle offers are accepted';
    else
      raise exception 'a scoped offer is still refused (%) — review the offers CHECK constraints by hand', sqlerrm;
    end if;
  end;
end
$mig$;

commit;

-- ============================================================================
--  VERIFY
-- ============================================================================
--  1. place_order asks the helper, and the old lookup is gone:
--
--       select p.proname,
--              p.prosrc like '%offer_applies(o, v_prod)%'  as uses_helper,
--              p.prosrc like '%o.product_id = v_prod.id%'  as old_lookup_left
--         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--        where n.nspname = 'public' and p.proname = 'place_order';
--
--     → uses_helper true, old_lookup_left false.
--
--  2. From the dashboard, create a flash offer for "All products" at 10%, open
--     the store: every card shows the -10% ribbon. Put one item in the basket
--     and order it — the order's line price is the discounted one. Then press
--     "Stop all offers" and the ribbons go.
--
-- ============================================================================
--  ROLLBACK
-- ============================================================================
--  Turn the scoped offers off first (they would otherwise become one-product
--  offers with no product, i.e. cover nothing):
--
--    update public.offers set active = false where scope <> 'product';
--
--  then make the helper behave exactly like the old lookup:
--
--    create or replace function public.offer_applies(o public.offers, p public.products)
--    returns boolean language sql stable set search_path = public
--    as $fn$ select o.product_id = p.id $fn$;
--
--  place_order picks that up immediately; no second rewrite is needed.
-- ============================================================================
