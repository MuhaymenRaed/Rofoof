-- ============================================================================
--  Seasonal storefront — the season switch and the home-page message
-- ============================================================================
--
--  WHAT
--    settings.seasonal_theme   which seasonal dress the storefront wears:
--                              'none', or a season id from lib/seasons.ts
--                              ('christmas' today). Drives the falling snow on
--                              every page and the welcome flurry on the home
--                              page. Switched from Dashboard → Storefront, or
--                              from the pill at the top of every dashboard page.
--    settings.home_note_ar/en  the admin's message under the home-page hero,
--    settings.home_note_active edited in place on the home page (pen icon) or
--                              from Dashboard → Storefront.
--
--  The app is deployed AHEAD of this file. Until it runs, the storefront shows
--  the fallback season (Christmas, see SEASON_FALLBACK) and no home message,
--  and the dashboard switches report "run docs/seasonal-storefront.sql" rather
--  than appearing to save.
--
--  Run once, by hand, in the Supabase SQL editor. Safe to re-run: the season is
--  only set to Christmas on the run that CREATES the column, so re-running never
--  turns back on a season the admin has switched off.
-- ============================================================================

begin;

do $mig$
declare
  v_new boolean;
begin
  v_new := not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'settings' and column_name = 'seasonal_theme'
  );

  alter table public.settings
    add column if not exists seasonal_theme   text    not null default 'none',
    add column if not exists home_note_ar     text    not null default '',
    add column if not exists home_note_en     text    not null default '',
    add column if not exists home_note_active boolean not null default false;

  if v_new then
    -- What the storefront has been showing since the deploy (the fallback), so
    -- running this changes nothing a shopper can see.
    update public.settings set seasonal_theme = 'christmas';
    raise notice 'seasonal_theme created, set to christmas';
  end if;
end
$mig$;

-- A slug, not a fixed list: adding a season is an app change (lib/seasons.ts)
-- and should not need a migration. The app ignores ids it doesn't know.
alter table public.settings drop constraint if exists settings_seasonal_theme_check;
alter table public.settings add constraint settings_seasonal_theme_check
  check (seasonal_theme ~ '^[a-z][a-z0-9_-]{0,31}$');

-- The editor caps the note at 160 characters; this is only a backstop against
-- something other than the editor writing a novel into the home page.
alter table public.settings drop constraint if exists settings_home_note_length_check;
alter table public.settings add constraint settings_home_note_length_check
  check (char_length(home_note_ar) <= 400 and char_length(home_note_en) <= 400);

commit;

-- ============================================================================
--  VERIFY
-- ============================================================================
--    select seasonal_theme, home_note_active, home_note_ar from public.settings;
--
--  → christmas, false, ''. Then flip the season off from the dashboard and
--    reload the home page: the snow is gone. Flip it back on.
--
-- ============================================================================
--  ROLLBACK
-- ============================================================================
--    alter table public.settings
--      drop column if exists seasonal_theme,
--      drop column if exists home_note_ar,
--      drop column if exists home_note_en,
--      drop column if exists home_note_active;
--
--  The app falls back to the default season and no message, as before the run.
-- ============================================================================
