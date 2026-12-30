/**
 * Database types for the rofoof Supabase schema (see supabase/migrations).
 * Hand-authored to match 0001_init.sql + 0002_backend.sql. If you change the
 * schema, regenerate with:
 *   npx supabase gen types typescript --project-id kzcsriqzxgcdeikjmivg > lib/supabase/types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BadgeType = "bestseller" | "new" | "waterproof";
/** Mirrors the public.order_status enum — see docs/order-status-preparing.sql. */
export type OrderStatusDb =
  | "review"
  | "accepted"
  | "preparing"
  | "shipped"
  | "delivered";
export type CouponType = "percent" | "fixed";
export type UserRole = "customer" | "admin";
export type ProductKindDb = "standard" | "package" | "tiered";
export type OfferKindDb = "bundle" | "cart_percent" | "cart_delivery" | "flash";

type Timestamps = { created_at: string; updated_at: string };

export interface Database {
  public: {
    Tables: {
      provinces: {
        Row: {
          code: string;
          name_ar: string;
          name_en: string;
          sort_order: number;
        };
        Insert: {
          code: string;
          name_ar: string;
          name_en: string;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["provinces"]["Insert"]>;
        Relationships: [];
      };
      categories: {
        Row: {
          code: string;
          name_ar: string;
          name_en: string;
          icon: string;
          sort_order: number;
          is_deleted: boolean;
          deleted_at: string | null;
          /**
           * Which of the store's two filter boxes the chip lives in — "type"
           * or "theme". Optional because it arrives with
           * docs/category-groups.sql, which may not have been run yet; the
           * reader in lib/data/catalog.ts drops the column and groups by code
           * when it isn't there.
           */
          category_group?: string | null;
        };
        Insert: {
          code: string;
          name_ar: string;
          name_en: string;
          icon?: string;
          sort_order?: number;
          is_deleted?: boolean;
          deleted_at?: string | null;
          category_group?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      fandoms: {
        Row: {
          code: string;
          name_ar: string;
          name_en: string;
          sort_order: number;
          is_deleted: boolean;
          deleted_at: string | null;
        };
        Insert: {
          code: string;
          name_ar: string;
          name_en: string;
          sort_order?: number;
          is_deleted?: boolean;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["fandoms"]["Insert"]>;
        Relationships: [];
      };
      coupons: {
        Row: {
          code: string;
          discount_type: CouponType;
          value: number;
          min_subtotal: number;
          active: boolean;
          usage_limit: number | null;
          used_count: number;
          per_user_limit: number | null;
          target_user_ids: string[] | null;
          product_ids: string[] | null;
          title: string | null;
          starts_at: string | null;
          ends_at: string | null;
          created_at: string;
          is_deleted: boolean;
          deleted_at: string | null;
        };
        Insert: {
          code: string;
          discount_type: CouponType;
          value: number;
          min_subtotal?: number;
          active?: boolean;
          usage_limit?: number | null;
          per_user_limit?: number | null;
          target_user_ids?: string[] | null;
          product_ids?: string[] | null;
          title?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          is_deleted?: boolean;
        };
        // `used_count` is written by the redemption ledger (lib/coupon-guard),
        // never by an admin form — hence Update-only, not part of Insert.
        Update: Partial<Database["public"]["Tables"]["coupons"]["Insert"]> & {
          used_count?: number;
        };
        Relationships: [];
      };
      coupon_redemptions: {
        Row: {
          id: string;
          coupon_code: string;
          user_id: string | null;
          order_code: string | null;
          created_at: string;
          /** Added by docs/coupon-device-limits.sql — see lib/coupon-guard.ts. */
          device_id?: string | null;
          customer_phone?: string | null;
        };
        Insert: {
          coupon_code: string;
          user_id?: string | null;
          order_code?: string | null;
          device_id?: string | null;
          customer_phone?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["coupon_redemptions"]["Insert"]
        >;
        Relationships: [];
      };
      volume_tiers: {
        Row: { min_qty: number; unit_price: number };
        Insert: { min_qty: number; unit_price: number };
        Update: Partial<{ min_qty: number; unit_price: number }>;
        Relationships: [];
      };
      login_attempts: {
        Row: {
          id: number;
          identifier: string;
          success: boolean;
          created_at: string;
        };
        Insert: { identifier: string; success?: boolean };
        Update: Partial<{ identifier: string; success: boolean }>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          phone: string | null;
          phone2: string | null;
          role: UserRole;
          default_province_code: string | null;
        } & Timestamps;
        Insert: {
          id: string;
          full_name?: string | null;
          phone?: string | null;
          phone2?: string | null;
          role?: UserRole;
          default_province_code?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name_ar: string;
          name_en: string;
          sub_ar: string;
          sub_en: string;
          description_ar: string;
          description_en: string;
          price: number;
          emoji: string;
          image_url: string | null;
          images: string[];
          /**
           * Print masters, index-aligned with `images`; absent until
           * docs/product-print-images.sql runs. See Product.printImages.
           */
          print_images?: string[] | null;
          /** the product's own mp3; absent until the 2026-12-27 SQL has been run */
          music_url?: string | null;
          music_title?: string | null;
          /** absent until docs/00-RUN-THIS.sql has been run */
          music_volume?: number | null;
          /** large and small; absent until docs/00-RUN-THIS.sql has been run */
          two_sizes?: boolean | null;
          price_small?: number | null;
          color: string;
          category_code: string;
          badge: BadgeType | null;
          tags: string[];
          waterproof: boolean;
          sold_out: boolean;
          is_active: boolean;
          stock: number;
          discount_percent: number;
          discount_fixed: number;
          volume_priced: boolean;
          kind: ProductKindDb;
          waterproof_surcharge: number;
          allow_custom_image: boolean;
          sort_order: number;
          is_featured: boolean;
          is_deleted: boolean;
          deleted_at: string | null;
          /** restock-queue tracking; absent until docs/restock-queue.sql runs */
          restock_baseline?: number;
          restock_blacklisted?: boolean;
          restock_last_qty?: number | null;
          restocked_at?: string | null;
          restock_dismissed_at?: string | null;
          restock_tracking_started_at?: string | null;
        } & Timestamps;
        Insert: {
          id: string;
          name_ar: string;
          name_en: string;
          sub_ar?: string;
          sub_en?: string;
          description_ar?: string;
          description_en?: string;
          price: number;
          emoji?: string;
          image_url?: string | null;
          images?: string[];
          print_images?: string[] | null;
          music_url?: string;
          music_title?: string;
          music_volume?: number;
          two_sizes?: boolean;
          price_small?: number | null;
          color?: string;
          category_code: string;
          badge?: BadgeType | null;
          tags?: string[];
          waterproof?: boolean;
          sold_out?: boolean;
          is_active?: boolean;
          stock?: number;
          discount_percent?: number;
          discount_fixed?: number;
          volume_priced?: boolean;
          kind?: ProductKindDb;
          waterproof_surcharge?: number;
          allow_custom_image?: boolean;
          sort_order?: number;
          is_featured?: boolean;
          is_deleted?: boolean;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      product_items: {
        Row: {
          id: string;
          product_id: string;
          image_url: string;
          name_ar: string;
          name_en: string;
          price: number | null;
          /** units left of THIS design; absent until the migration lands */
          stock?: number;
          sort_order: number;
          is_active: boolean;
          is_deleted: boolean;
          created_at: string;
          /** restock-queue tracking; absent until docs/restock-queue.sql runs */
          restock_baseline?: number;
          restock_blacklisted?: boolean;
          restock_last_qty?: number | null;
          restocked_at?: string | null;
          restock_dismissed_at?: string | null;
          restock_tracking_started_at?: string | null;
        };
        Insert: {
          product_id: string;
          image_url: string;
          name_ar?: string;
          name_en?: string;
          price?: number | null;
          stock?: number;
          sort_order?: number;
          is_active?: boolean;
        };
        Update: Partial<
          Database["public"]["Tables"]["product_items"]["Insert"]
        >;
        Relationships: [];
      };
      subcategories: {
        Row: {
          code: string;
          category_code: string;
          name_ar: string;
          name_en: string;
          sort_order: number;
          is_deleted: boolean;
          created_at: string;
        };
        Insert: {
          code: string;
          category_code: string;
          name_ar: string;
          name_en: string;
          sort_order?: number;
          is_deleted?: boolean;
        };
        Update: Partial<
          Database["public"]["Tables"]["subcategories"]["Insert"]
        >;
        Relationships: [];
      };
      product_subcategories: {
        Row: { product_id: string; subcategory_code: string };
        Insert: { product_id: string; subcategory_code: string };
        Update: Partial<{ product_id: string; subcategory_code: string }>;
        Relationships: [];
      };
      product_price_tiers: {
        Row: { product_id: string; min_qty: number; unit_price: number };
        Insert: { product_id: string; min_qty: number; unit_price: number };
        Update: Partial<{ min_qty: number; unit_price: number }>;
        Relationships: [];
      };
      custom_pricing: {
        Row: { kind: string; unit_price: number; waterproof_extra: number };
        Insert: { kind: string; unit_price: number; waterproof_extra?: number };
        Update: Partial<{ unit_price: number; waterproof_extra: number }>;
        Relationships: [];
      };
      telegram_subscribers: {
        Row: {
          chat_id: number;
          username: string | null;
          first_name: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          chat_id: number;
          username?: string | null;
          first_name?: string | null;
          is_active?: boolean;
        };
        Update: Partial<{
          username: string | null;
          first_name: string | null;
          is_active: boolean;
        }>;
        Relationships: [];
      };
      offers: {
        Row: {
          id: string;
          kind: OfferKindDb;
          title_ar: string;
          title_en: string;
          product_id: string | null;
          /** product | category | all — absent until docs/offer-scope.sql runs */
          scope?: string;
          category_code?: string | null;
          buy_qty: number | null;
          free_qty: number | null;
          min_cart_total: number | null;
          percent: number | null;
          fixed_amount: number | null;
          delivery_fee: number | null;
          user_id: string | null;
          starts_at: string | null;
          ends_at: string | null;
          active: boolean;
          is_deleted: boolean;
          created_at: string;
        };
        Insert: {
          kind: OfferKindDb;
          title_ar: string;
          title_en: string;
          product_id?: string | null;
          scope?: string;
          category_code?: string | null;
          buy_qty?: number | null;
          free_qty?: number | null;
          min_cart_total?: number | null;
          percent?: number | null;
          fixed_amount?: number | null;
          delivery_fee?: number | null;
          user_id?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          active?: boolean;
          is_deleted?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["offers"]["Insert"]>;
        Relationships: [];
      };
      featured_groups: {
        Row: {
          id: string;
          name_ar: string;
          name_en: string;
          sort_order: number;
          link_scope: string | null;
          link_value: string | null;
          is_deleted: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name_ar: string;
          name_en: string;
          sort_order?: number;
          link_scope?: string | null;
          link_value?: string | null;
          is_deleted?: boolean;
        };
        Update: Partial<
          Database["public"]["Tables"]["featured_groups"]["Insert"]
        >;
        Relationships: [];
      };
      featured_group_products: {
        Row: { group_id: string; product_id: string; sort_order: number };
        Insert: { group_id: string; product_id: string; sort_order?: number };
        Update: Partial<{
          group_id: string;
          product_id: string;
          sort_order: number;
        }>;
        Relationships: [];
      };
      product_categories: {
        Row: { product_id: string; category_code: string };
        Insert: { product_id: string; category_code: string };
        Update: Partial<{ product_id: string; category_code: string }>;
        Relationships: [];
      };
      product_fandoms: {
        Row: { product_id: string; fandom_code: string };
        Insert: { product_id: string; fandom_code: string };
        Update: Partial<{ product_id: string; fandom_code: string }>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          code: string;
          user_id: string | null;
          customer_name: string;
          customer_phone: string;
          customer_phone2: string | null;
          province_code: string | null;
          address_line: string | null;
          notes: string | null;
          status: OrderStatusDb;
          coupon_code: string | null;
          subtotal: number;
          discount_total: number;
          delivery_fee: number;
          total: number;
          tracking: string | null;
          offer_note: string | null;
          is_custom: boolean;
          custom_type: string | null;
          custom_images: string[];
          custom_waterproof: boolean;
          is_deleted: boolean;
        } & Timestamps;
        Insert: {
          user_id?: string | null;
          customer_name: string;
          customer_phone: string;
          customer_phone2?: string | null;
          province_code?: string | null;
          address_line?: string | null;
          notes?: string | null;
          status?: OrderStatusDb;
          coupon_code?: string | null;
          delivery_fee?: number;
          discount_total?: number;
          is_deleted?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Insert"]> & {
          status?: OrderStatusDb;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          item_id: string | null;
          name_ar_snapshot: string;
          name_en_snapshot: string;
          item_name_ar: string | null;
          item_name_en: string | null;
          unit_price: number;
          qty: number;
          free_qty: number;
          waterproof: boolean;
          custom_image_url: string | null;
          note: string | null;
          line_total: number;
          /**
           * The three columns below are optional because schema and code deploy
           * independently here (see AGENTS.md). They arrive with
           * docs/admin-manual-pricing.sql; until it runs, reads simply don't
           * carry them — `order_items(*)` never fails for a column it doesn't
           * know about, unlike an explicit select.
           */
          /** artwork for THIS custom request alone (grouped, not pooled) */
          custom_images?: string[] | null;
          /** special orders: sheet size, copies, brooch sizes (lib/special.ts parseSpec) */
          custom_spec?: unknown;
          /** 'brooch' | 'sticker' | 'poster' | 'medal' | 'manual' */
          custom_kind?: string | null;
          /** exact line total set by an admin, overriding unit_price × qty */
          manual_total?: number | null;
        };
        Insert: {
          order_id: string;
          product_id?: string | null;
          item_id?: string | null;
          name_ar_snapshot: string;
          name_en_snapshot: string;
          item_name_ar?: string | null;
          item_name_en?: string | null;
          unit_price: number;
          qty: number;
          free_qty?: number;
          waterproof?: boolean;
          custom_image_url?: string | null;
          note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["order_items"]["Insert"]>;
        Relationships: [];
      };
      /** The shop's custom products — docs/special-orders.sql, which may not have run yet. */
      special_products: {
        Row: {
          id: string;
          kind: string;
          name_ar: string;
          name_en: string;
          description_ar: string;
          description_en: string;
          samples: string[] | null;
          category_codes: string[] | null;
          price: number;
          price_small: number | null;
          /** absent until the 2026-12-27 SQL has been run */
          price_per_sticker?: number | null;
          waterproof_extra: number | null;
          /** these four are absent until docs/00-RUN-THIS.sql has been run */
          sizes?: string | null;
          music_url?: string | null;
          music_title?: string | null;
          music_volume?: number | null;
          is_active: boolean;
          is_deleted: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          kind: string;
          name_ar: string;
          name_en?: string;
          description_ar?: string;
          description_en?: string;
          samples?: string[];
          category_codes?: string[];
          price: number;
          price_small?: number | null;
          price_per_sticker?: number | null;
          waterproof_extra?: number | null;
          sizes?: string;
          music_url?: string;
          music_title?: string;
          music_volume?: number;
          is_active?: boolean;
          is_deleted?: boolean;
          sort_order?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["special_products"]["Insert"]>;
        Relationships: [];
      };
      /** Each section's look and sound — docs/sections-and-notifications.sql. */
      section_styles: {
        Row: {
          code: string;
          title_ar: string;
          title_en: string;
          tagline_ar: string;
          tagline_en: string;
          image_url: string;
          particles_active: boolean;
          particle_images: string[] | null;
          music_active: boolean;
          music_url: string;
          music_title: string;
          music_loop: boolean;
          /** these four are absent until the 2026-12-27 SQL has been run */
          cover_url?: string | null;
          intro_active?: boolean | null;
          intro_url?: string | null;
          intro_title?: string | null;
          /** these two are absent until docs/00-RUN-THIS.sql has been run */
          music_volume?: number | null;
          intro_volume?: number | null;
          updated_at: string;
        };
        Insert: {
          code: string;
          title_ar?: string;
          title_en?: string;
          tagline_ar?: string;
          tagline_en?: string;
          image_url?: string;
          particles_active?: boolean;
          particle_images?: string[];
          music_active?: boolean;
          music_url?: string;
          music_title?: string;
          music_loop?: boolean;
          cover_url?: string;
          intro_active?: boolean;
          intro_url?: string;
          intro_title?: string;
          music_volume?: number;
          intro_volume?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["section_styles"]["Insert"]>;
        Relationships: [];
      };
      /** Messages the admin sends to the bell — docs/sections-and-notifications.sql. */
      notifications: {
        Row: {
          id: string;
          created_at: string;
          /** null = everyone */
          user_id: string | null;
          title_ar: string;
          title_en: string;
          body_ar: string;
          body_en: string;
          link: string;
          is_deleted: boolean;
        };
        Insert: {
          user_id?: string | null;
          title_ar: string;
          title_en?: string;
          body_ar?: string;
          body_en?: string;
          link?: string;
          is_deleted?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
        Relationships: [];
      };
      favorites: {
        Row: {
          user_id: string;
          product_id: string;
          created_at: string;
          is_deleted: boolean;
          deleted_at: string | null;
        };
        Insert: {
          user_id: string;
          product_id: string;
          is_deleted?: boolean;
          deleted_at?: string | null;
        };
        Update: Partial<{
          user_id: string;
          product_id: string;
          is_deleted: boolean;
          deleted_at: string | null;
        }>;
        Relationships: [];
      };
      /**
       * Per-province delivery fees — the admin's exceptions to the two columns
       * on `settings`. A province with no row here is charged by the old
       * Karbala-vs-the-rest rule, so the table is allowed to be sparse and is
       * allowed not to exist at all (until docs/province-delivery-fees.sql is
       * run). See deliveryFeeFor().
       */
      /**
       * One row per page a visitor opened, written by the storefront
       * (components/layout/visit-tracker.tsx). `visitor_id` is a random number
       * the browser made for itself, so counting distinct ones counts browsers,
       * never people.
       */
      /** Phones that asked for notifications: server only (docs/00-RUN-THIS.sql). */
      push_subscriptions: {
        Row: {
          endpoint: string;
          p256dh: string;
          auth: string;
          user_id: string | null;
          lang: string;
          installed: boolean;
          order_codes: string[];
          created_at: string;
          seen_at: string;
        };
        Insert: {
          endpoint: string;
          p256dh: string;
          auth: string;
          user_id?: string | null;
          lang?: string;
          installed?: boolean;
          order_codes?: string[];
          seen_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Insert"]>;
        Relationships: [];
      };
      page_views: {
        Row: {
          id: string;
          page_path: string;
          visitor_id: string;
          source: string | null;
          device: string | null;
          created_at: string;
        };
        Insert: { page_path: string; visitor_id: string; source?: string | null; device?: string | null };
        Update: Partial<{ page_path: string; visitor_id: string }>;
        Relationships: [];
      };
      province_delivery_fees: {
        Row: { province_code: string; fee: number; updated_at: string };
        Insert: { province_code: string; fee: number };
        Update: Partial<{ province_code: string; fee: number }>;
        Relationships: [];
      };
      settings: {
        Row: {
          id: boolean;
          announcement_ar: string | null;
          announcement_en: string | null;
          announcement_active: boolean;
          promo_code: string | null;
          delivery_fee_default: number;
          delivery_fee_karbala: number;
          /** home-page delivery banner on/off; absent until the migration lands */
          delivery_notice_active?: boolean;
          /** waterproof add-on master switches; absent until docs/waterproof-switches.sql runs */
          waterproof_products_active?: boolean;
          waterproof_custom_active?: boolean;
          stat_followers: string;
          stat_products: string;
          stat_rating: string;
          /** docs/seasonal-storefront.sql — absent until it has been run */
          seasonal_theme?: string;
          home_note_ar?: string;
          home_note_en?: string;
          home_note_active?: boolean;
          /** absent until docs/00-RUN-THIS.sql has been run */
          home_note_style?: string;
          featured_title_ar: string | null;
          featured_title_en: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          announcement_ar?: string | null;
          announcement_en?: string | null;
          announcement_active?: boolean;
          promo_code?: string | null;
          delivery_fee_default?: number;
          delivery_fee_karbala?: number;
          delivery_notice_active?: boolean;
          waterproof_products_active?: boolean;
          waterproof_custom_active?: boolean;
          stat_followers?: string;
          stat_products?: string;
          stat_rating?: string;
          seasonal_theme?: string;
          home_note_ar?: string;
          home_note_en?: string;
          home_note_active?: boolean;
          home_note_style?: string;
          featured_title_ar?: string | null;
          featured_title_en?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["settings"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: {
      daily_revenue: {
        Row: {
          day: string | null;
          revenue: number | null;
          orders: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      cancel_order: { Args: { p_code: string }; Returns: boolean };
      preview_coupon: {
        Args: { p_code: string; p_subtotal: number };
        Returns: Json;
      };
      search_products: {
        Args: { search_term: string; match_limit?: number };
        Returns: { id: string; score: number }[];
      };
      place_order: {
        Args: {
          p_customer_name: string;
          p_customer_phone: string;
          p_province_code: string | null;
          p_address_line: string | null;
          p_notes: string | null;
          p_items: Json;
          p_coupon_code: string | null;
          /** custom design requests folded into the same order (optional) */
          p_customs?: Json;
        };
        Returns: Json;
      };
      dashboard_stats: { Args: Record<string, never>; Returns: Json };
      /** Changes whenever a row the storefront shows does (lib/data/shared-copy.ts). */
      catalog_version: { Args: Record<string, never>; Returns: string };
      /** Service role only: units ordered, by product id. */
      sales_by_product: { Args: Record<string, never>; Returns: Record<string, number> };
      /** Service role only: a period's visits, for the overview (lib/data/dashboard.ts). */
      visitor_report: { Args: { p_from: string; p_to: string }; Returns: Json };
      /** Service role only: visits, sales and buyers of any days (lib/data/visitors.ts). */
      shop_report: { Args: { p_from: string; p_to: string; p_counted: string }; Returns: Json };
      /** The kinds checkout prices by size (docs/00-RUN-THIS.sql); missing until it runs. */
      admin_customers: {
        Args: { p_limit: number; p_offset: number };
        Returns: Json;
      };
      admin_set_product_categories: {
        Args: { p_id: string; p_codes: string[] };
        Returns: string[];
      };
      admin_create_category: {
        Args: { p_code: string; p_name_ar: string; p_name_en: string };
        Returns: Json;
      };
      admin_set_product_fandoms: {
        Args: { p_id: string; p_codes: string[] };
        Returns: string[];
      };
      admin_create_fandom: {
        Args: { p_code: string; p_name_ar: string; p_name_en: string };
        Returns: Json;
      };
      admin_set_product_items: {
        Args: { p_id: string; p_items: Json };
        Returns: number;
      };
      /** move an order's pieces off the shelf (true) or put them back (false) */
      admin_set_order_stock: {
        Args: { p_code: string; p_apply: boolean };
        Returns: Json;
      };
      admin_set_price_tiers: {
        Args: { p_id: string; p_tiers: Json };
        Returns: number;
      };
      /** The restock queue list — see docs/restock-queue.sql. */
      admin_restock_queue: {
        Args: {
          p_search?: string | null;
          p_categories?: string[] | null;
          p_kind?: string | null;
          p_sort?: string;
          p_blacklisted?: boolean;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Json;
      };
      admin_restock_item_detail: {
        Args: { p_product_id: string; p_item_id?: string | null };
        Returns: Json;
      };
      admin_apply_restock: {
        Args: { p_product_id: string; p_item_id: string | null; p_qty: number };
        Returns: Json;
      };
      admin_set_restock_blacklist: {
        Args: {
          p_product_id: string;
          p_item_id: string | null;
          p_blacklisted: boolean;
        };
        Returns: Json;
      };
      /** Discard one row: no stock change, and it returns on the next sale. */
      admin_dismiss_restock: {
        Args: { p_product_id: string; p_item_id: string | null };
        Returns: Json;
      };
      place_custom_request: {
        Args: {
          p_customer_name: string;
          p_customer_phone: string;
          p_province_code: string | null;
          p_address_line: string | null;
          p_type: string;
          p_waterproof: boolean;
          p_description: string | null;
          p_images: string[];
        };
        Returns: Json;
      };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      /** Guest order lookup by code + phone (SECURITY DEFINER); null on mismatch. */
      track_order: { Args: { p_code: string; p_phone: string }; Returns: Json };
      /** Guest order cancel by code + phone (SECURITY DEFINER); null on mismatch. */
      cancel_order_guest: {
        Args: { p_code: string; p_phone: string };
        Returns: Json;
      };
    };
    Enums: {
      badge_type: BadgeType;
      order_status: OrderStatusDb;
      coupon_type: CouponType;
      user_role: UserRole;
    };
    CompositeTypes: Record<string, never>;
  };
}

/* Convenience row aliases */
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItemRow = Database["public"]["Tables"]["order_items"]["Row"];
export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
export type FandomRow = Database["public"]["Tables"]["fandoms"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type SettingsRow = Database["public"]["Tables"]["settings"]["Row"];
