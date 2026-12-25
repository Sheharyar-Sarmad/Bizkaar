-- ============================================================
-- BIZKAAR ADMIN AUTHENTICATION DATABASE
-- PostgreSQL / Neon
-- Maximum administrator accounts: 2
--
-- Tables:
--   public.admin_accounts
--   public.admin_sessions
--   public.admin_notifications
--
-- Google identity is verified through Clerk.
-- Bizkaar manages its own application sessions.
-- No passwords or raw session tokens are stored here.
-- ============================================================

BEGIN;

-- 1. ADMIN ACCOUNTS
CREATE TABLE IF NOT EXISTS public.admin_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone_number VARCHAR(30) NOT NULL,
    clerk_user_id VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admin_accounts_account_name_not_empty
        CHECK (LENGTH(TRIM(account_name)) > 0),
    CONSTRAINT admin_accounts_first_name_not_empty
        CHECK (LENGTH(TRIM(first_name)) > 0),
    CONSTRAINT admin_accounts_last_name_not_empty
        CHECK (LENGTH(TRIM(last_name)) > 0),
    CONSTRAINT admin_accounts_email_not_empty
        CHECK (LENGTH(TRIM(email)) > 0),
    CONSTRAINT admin_accounts_phone_not_empty
        CHECK (LENGTH(TRIM(phone_number)) > 0),
    CONSTRAINT admin_accounts_clerk_user_id_unique
        UNIQUE (clerk_user_id)
);

-- Case-insensitive uniqueness.
CREATE UNIQUE INDEX IF NOT EXISTS admin_accounts_email_unique_idx
    ON public.admin_accounts (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS admin_accounts_account_name_unique_idx
    ON public.admin_accounts (LOWER(account_name));


-- 2. ENFORCE MAXIMUM TWO ADMINISTRATOR ACCOUNTS.
-- Advisory transaction lock serializes concurrent inserts.
CREATE OR REPLACE FUNCTION public.enforce_admin_account_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    current_admin_count INTEGER;
BEGIN
    PERFORM pg_advisory_xact_lock(741852, 1);

    SELECT COUNT(*)
      INTO current_admin_count
      FROM public.admin_accounts;

    IF current_admin_count >= 2 THEN
        RAISE EXCEPTION
            'Bizkaar administrator account limit reached. Maximum allowed: 2.'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_admin_account_limit_trigger
    ON public.admin_accounts;

CREATE TRIGGER enforce_admin_account_limit_trigger
BEFORE INSERT ON public.admin_accounts
FOR EACH ROW
EXECUTE FUNCTION public.enforce_admin_account_limit();


-- 3. AUTOMATIC UPDATED_AT MANAGEMENT.
CREATE OR REPLACE FUNCTION public.set_admin_account_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_admin_account_updated_at_trigger
    ON public.admin_accounts;

CREATE TRIGGER set_admin_account_updated_at_trigger
BEFORE UPDATE ON public.admin_accounts
FOR EACH ROW
EXECUTE FUNCTION public.set_admin_account_updated_at();


-- 4. ADMIN SESSIONS.
-- Store only SHA-256 hashes of cryptographically random tokens.
-- IP and User-Agent are optional audit metadata, never credentials.
CREATE TABLE IF NOT EXISTS public.admin_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL
        REFERENCES public.admin_accounts(id)
        ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admin_sessions_token_hash_format
        CHECK (
            LENGTH(token_hash) = 64
            AND token_hash ~ '^[a-f0-9]{64}$'
        ),
    CONSTRAINT admin_sessions_user_agent_length
        CHECK (user_agent IS NULL OR LENGTH(user_agent) <= 2048),
    CONSTRAINT admin_sessions_expiry_valid
        CHECK (expires_at > created_at),
    CONSTRAINT admin_sessions_last_used_valid
        CHECK (last_used_at IS NULL OR last_used_at >= created_at),
    CONSTRAINT admin_sessions_revocation_valid
        CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS admin_sessions_admin_id_idx
    ON public.admin_sessions (admin_id);

CREATE INDEX IF NOT EXISTS admin_sessions_active_lookup_idx
    ON public.admin_sessions (token_hash, expires_at)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx
    ON public.admin_sessions (expires_at);


-- 5. ADMIN NOTIFICATIONS.
-- Each administrator has an independent read/unread state.
CREATE TABLE IF NOT EXISTS public.admin_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL
        REFERENCES public.admin_accounts(id)
        ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::JSONB,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admin_notifications_type_not_empty
        CHECK (LENGTH(TRIM(type)) > 0),
    CONSTRAINT admin_notifications_title_not_empty
        CHECK (LENGTH(TRIM(title)) > 0),
    CONSTRAINT admin_notifications_message_not_empty
        CHECK (LENGTH(TRIM(message)) > 0),
    CONSTRAINT admin_notifications_read_consistency
        CHECK (
            (is_read = FALSE AND read_at IS NULL)
            OR
            (is_read = TRUE AND read_at IS NOT NULL)
        )
);

CREATE INDEX IF NOT EXISTS admin_notifications_admin_created_idx
    ON public.admin_notifications (admin_id, created_at DESC);

CREATE INDEX IF NOT EXISTS admin_notifications_unread_idx
    ON public.admin_notifications (admin_id, created_at DESC)
    WHERE is_read = FALSE;


-- 6. DOCUMENTATION.
COMMENT ON TABLE public.admin_accounts IS
    'Provisioned Bizkaar platform administrator identities; maximum two rows.';

COMMENT ON COLUMN public.admin_accounts.clerk_user_id IS
    'Verified Clerk user ID bound by trusted server-side provisioning.';

COMMENT ON TABLE public.admin_sessions IS
    'Bizkaar-managed administrator sessions; stores only token hashes.';

COMMENT ON COLUMN public.admin_sessions.ip_address IS
    'Optional request IP metadata for security auditing; never an authentication factor.';

COMMENT ON COLUMN public.admin_sessions.user_agent IS
    'Optional browser/client User-Agent metadata; untrusted and not an authentication factor.';

COMMENT ON TABLE public.admin_notifications IS
    'Per-administrator notifications with independent read state.';

COMMIT;


-- ============================================================
-- 7. EMAIL DELIVERY RECORDS
-- Matches EmailDeliveryRepository
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_delivery_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    idempotency_key VARCHAR(255) NOT NULL UNIQUE,
    event_id UUID,
    correlation_id VARCHAR(255),

    recipient_email VARCHAR(255) NOT NULL,
    template_identifier VARCHAR(150) NOT NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'BREVO',

    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    attempts INTEGER NOT NULL DEFAULT 0,

    provider_message_id VARCHAR(255),

    last_error TEXT,

    accepted_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT email_delivery_records_recipient_not_empty
        CHECK (LENGTH(TRIM(recipient_email)) > 0),

    CONSTRAINT email_delivery_records_template_not_empty
        CHECK (LENGTH(TRIM(template_identifier)) > 0),

    CONSTRAINT email_delivery_records_attempts_valid
        CHECK (attempts >= 0),

    CONSTRAINT email_delivery_records_status_valid
        CHECK (
            status IN (
                'PENDING',
                'PROCESSING',
                'ACCEPTED',
                'DELIVERED',
                'BOUNCED',
                'FAILED',
                'UNCERTAIN'
            )
        )
);

CREATE INDEX IF NOT EXISTS email_delivery_records_status_created_idx
    ON public.email_delivery_records (status, created_at DESC);

CREATE INDEX IF NOT EXISTS email_delivery_records_provider_message_idx
    ON public.email_delivery_records (provider_message_id)
    WHERE provider_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS email_delivery_records_event_id_idx
    ON public.email_delivery_records (event_id)
    WHERE event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS email_delivery_records_correlation_id_idx
    ON public.email_delivery_records (correlation_id)
    WHERE correlation_id IS NOT NULL;


-- ============================================================
-- 8. EMAIL DELIVERY EVENTS
-- Persistent Brevo webhook deduplication and audit records.
-- Matches EmailDeliveryRepository.recordWebhookEvent()
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_delivery_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    email_delivery_id UUID
        REFERENCES public.email_delivery_records(id)
        ON DELETE SET NULL,

    dedupe_key VARCHAR(64) NOT NULL UNIQUE,

    provider_event VARCHAR(100) NOT NULL,
    mapped_status VARCHAR(30) NOT NULL,

    provider_message_id VARCHAR(255),

    occurred_at TIMESTAMPTZ,
    reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT email_delivery_events_dedupe_key_valid
        CHECK (
            LENGTH(dedupe_key) = 64
            AND dedupe_key ~ '^[a-f0-9]{64}$'
        ),

    CONSTRAINT email_delivery_events_provider_event_not_empty
        CHECK (LENGTH(TRIM(provider_event)) > 0),

    CONSTRAINT email_delivery_events_mapped_status_valid
        CHECK (
            mapped_status IN (
                'DELIVERED',
                'BOUNCED',
                'FAILED'
            )
        )
);

CREATE INDEX IF NOT EXISTS email_delivery_events_delivery_id_idx
    ON public.email_delivery_events (email_delivery_id);

CREATE INDEX IF NOT EXISTS email_delivery_events_received_idx
    ON public.email_delivery_events (created_at DESC);

CREATE INDEX IF NOT EXISTS email_delivery_events_provider_message_idx
    ON public.email_delivery_events (provider_message_id)
    WHERE provider_message_id IS NOT NULL;


-- ============================================================
-- 9. EMAIL DATABASE DOCUMENTATION
-- ============================================================

COMMENT ON TABLE public.email_delivery_records IS
    'Bizkaar transactional email delivery records, idempotency and provider outcomes.';

COMMENT ON TABLE public.email_delivery_events IS
    'Persistent Brevo webhook events with deduplication and delivery correlation.';

COMMENT ON COLUMN public.email_delivery_records.idempotency_key IS
    'Unique key preventing duplicate email requests.';

COMMENT ON COLUMN public.email_delivery_records.provider_message_id IS
    'Message identifier returned by the email provider.';

COMMENT ON COLUMN public.email_delivery_records.status IS
    'Current email delivery lifecycle status.';

COMMENT ON COLUMN public.email_delivery_events.dedupe_key IS
    'SHA-256 fingerprint used to detect duplicate provider webhook events.';

COMMENT ON COLUMN public.email_delivery_events.email_delivery_id IS
    'Matched internal delivery record; NULL when a webhook cannot be correlated.';

BEGIN;

CREATE TABLE IF NOT EXISTS public.outbox_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id VARCHAR(255) NOT NULL,

    event_type VARCHAR(150) NOT NULL,
    event_version INTEGER NOT NULL DEFAULT 1,

    topic VARCHAR(255) NOT NULL,

    payload JSONB NOT NULL,

    correlation_id VARCHAR(255) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    attempts INTEGER NOT NULL DEFAULT 0,

    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    locked_at TIMESTAMPTZ,

    published_at TIMESTAMPTZ,

    last_error TEXT,

    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT outbox_events_aggregate_type_not_empty
        CHECK (LENGTH(TRIM(aggregate_type)) > 0),

    CONSTRAINT outbox_events_aggregate_id_not_empty
        CHECK (LENGTH(TRIM(aggregate_id)) > 0),

    CONSTRAINT outbox_events_event_type_not_empty
        CHECK (LENGTH(TRIM(event_type)) > 0),

    CONSTRAINT outbox_events_topic_not_empty
        CHECK (LENGTH(TRIM(topic)) > 0),

    CONSTRAINT outbox_events_correlation_id_not_empty
        CHECK (LENGTH(TRIM(correlation_id)) > 0),

    CONSTRAINT outbox_events_version_valid
        CHECK (event_version >= 1),

    CONSTRAINT outbox_events_attempts_valid
        CHECK (attempts >= 0),

    CONSTRAINT outbox_events_status_valid
        CHECK (
            status IN (
                'PENDING',
                'PROCESSING',
                'PUBLISHED',
                'FAILED'
            )
        )
);

CREATE INDEX IF NOT EXISTS outbox_events_pending_claim_idx
    ON public.outbox_events (available_at, created_at)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS outbox_events_processing_locked_idx
    ON public.outbox_events (locked_at)
    WHERE status = 'PROCESSING';

CREATE INDEX IF NOT EXISTS outbox_events_published_idx
    ON public.outbox_events (published_at DESC)
    WHERE status = 'PUBLISHED';

CREATE INDEX IF NOT EXISTS outbox_events_failed_idx
    ON public.outbox_events (created_at DESC)
    WHERE status = 'FAILED';

CREATE INDEX IF NOT EXISTS outbox_events_correlation_idx
    ON public.outbox_events (correlation_id);

COMMENT ON TABLE public.outbox_events IS
    'Transactional outbox for reliable asynchronous event publishing to Kafka.';

COMMIT;


CREATE OR REPLACE FUNCTION public.cleanup_bizkaar_operational_data()
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_deleted INTEGER;
    v_total INTEGER;
    v_batches INTEGER;
    v_result JSONB := '{}'::JSONB;
BEGIN
    IF NOT pg_try_advisory_xact_lock(741852, 99) THEN
        RETURN jsonb_build_object(
            'status', 'skipped',
            'reason', 'Another cleanup is running'
        );
    END IF;

    -- 1. Email delivery events: retain 30 days.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT id
            FROM public.email_delivery_events
            WHERE created_at < NOW() - INTERVAL '30 days'
            ORDER BY created_at
            LIMIT 500
            FOR UPDATE SKIP LOCKED
        )
        DELETE FROM public.email_delivery_events e
        USING selected s
        WHERE e.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'email_delivery_events_deleted', v_total
    );

    -- 2. Completed email records: retain 30 days.
    -- Preserve records referenced by newer delivery events.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT r.id
            FROM public.email_delivery_records r
            WHERE r.status IN ('DELIVERED', 'BOUNCED', 'FAILED')
              AND r.updated_at < NOW() - INTERVAL '30 days'
              AND NOT EXISTS (
                  SELECT 1
                  FROM public.email_delivery_events e
                  WHERE e.email_delivery_id = r.id
              )
            ORDER BY r.updated_at
            LIMIT 500
            FOR UPDATE OF r SKIP LOCKED
        )
        DELETE FROM public.email_delivery_records r
        USING selected s
        WHERE r.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'email_delivery_records_deleted', v_total
    );

    -- 3. Published outbox events: retain 7 days.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT id
            FROM public.outbox_events
            WHERE status = 'PUBLISHED'
              AND published_at < NOW() - INTERVAL '7 days'
            ORDER BY published_at
            LIMIT 500
            FOR UPDATE SKIP LOCKED
        )
        DELETE FROM public.outbox_events o
        USING selected s
        WHERE o.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'published_outbox_events_deleted', v_total
    );

    -- 4. Failed outbox events: retain 30 days.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT id
            FROM public.outbox_events
            WHERE status = 'FAILED'
              AND created_at < NOW() - INTERVAL '30 days'
            ORDER BY created_at
            LIMIT 500
            FOR UPDATE SKIP LOCKED
        )
        DELETE FROM public.outbox_events o
        USING selected s
        WHERE o.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'failed_outbox_events_deleted', v_total
    );

    -- 5. Expired or revoked admin sessions.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT id
            FROM public.admin_sessions
            WHERE expires_at < NOW() - INTERVAL '7 days'
               OR revoked_at < NOW() - INTERVAL '7 days'
            ORDER BY created_at
            LIMIT 500
            FOR UPDATE SKIP LOCKED
        )
        DELETE FROM public.admin_sessions a
        USING selected s
        WHERE a.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'admin_sessions_deleted', v_total
    );

    -- 6. Read admin notifications: retain 30 days.
    v_total := 0;
    v_batches := 0;

    LOOP
        WITH selected AS (
            SELECT id
            FROM public.admin_notifications
            WHERE is_read = TRUE
              AND created_at < NOW() - INTERVAL '30 days'
            ORDER BY created_at
            LIMIT 500
            FOR UPDATE SKIP LOCKED
        )
        DELETE FROM public.admin_notifications n
        USING selected s
        WHERE n.id = s.id;

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
        v_total := v_total + v_deleted;
        v_batches := v_batches + 1;

        EXIT WHEN v_deleted = 0 OR v_batches >= 10;
    END LOOP;

    v_result := v_result || jsonb_build_object(
        'read_admin_notifications_deleted', v_total
    );

    RETURN jsonb_build_object(
        'status', 'success',
        'executed_at', NOW(),
        'deleted', v_result
    );
END;
$$;


BEGIN;

-- ============================================================
-- BIZKAAR TENANT FOUNDATION
-- PostgreSQL / Neon
--
-- Tables:
--   1. tenant_business_categories
--   2. tenants
--   3. tenant_accounts
--   4. subscription_plans
--   5. tenant_subscriptions
--
-- Existing dependency:
--   public.admin_accounts
--
-- Category thumbnails:
--   Cloudinary HTTPS URL stored in thumbnail_url.
-- ============================================================


-- ============================================================
-- 1. TENANT BUSINESS CATEGORIES
-- Platform Super Admin manages the category catalog.
-- ============================================================

CREATE TABLE public.tenant_business_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(150) NOT NULL,
    slug VARCHAR(160) NOT NULL,
    description TEXT,

    thumbnail_url TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL DEFAULT 0,

    created_by_admin_id UUID
        REFERENCES public.admin_accounts(id)
        ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tenant_business_categories_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT tenant_business_categories_slug_valid
        CHECK (
            slug = LOWER(slug)
            AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        ),

    CONSTRAINT tenant_business_categories_display_order_valid
        CHECK (display_order >= 0),

    CONSTRAINT tenant_business_categories_thumbnail_url_valid
        CHECK (
            thumbnail_url IS NULL
            OR LENGTH(TRIM(thumbnail_url)) > 0
        )
);

CREATE UNIQUE INDEX tenant_business_categories_slug_unique_idx
    ON public.tenant_business_categories (slug);

CREATE INDEX tenant_business_categories_active_order_idx
    ON public.tenant_business_categories (display_order)
    WHERE is_active = TRUE;

CREATE INDEX tenant_business_categories_created_by_admin_idx
    ON public.tenant_business_categories (created_by_admin_id)
    WHERE created_by_admin_id IS NOT NULL;


-- ============================================================
-- 2. TENANTS
-- Represents a business organization / workspace.
-- ============================================================

CREATE TABLE public.tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(150) NOT NULL,
    legal_name VARCHAR(200),

    slug VARCHAR(160) NOT NULL,

    business_category_id UUID NOT NULL,

    timezone VARCHAR(100) NOT NULL DEFAULT 'Asia/Karachi',
    locale VARCHAR(20) NOT NULL DEFAULT 'en',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tenants_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT tenants_slug_valid
        CHECK (
            slug = LOWER(slug)
            AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        ),

    CONSTRAINT tenants_timezone_not_empty
        CHECK (LENGTH(TRIM(timezone)) > 0),

    CONSTRAINT tenants_locale_not_empty
        CHECK (LENGTH(TRIM(locale)) > 0),

    CONSTRAINT tenants_business_category_fk
        FOREIGN KEY (business_category_id)
        REFERENCES public.tenant_business_categories(id)
        ON DELETE RESTRICT
);

CREATE UNIQUE INDEX tenants_slug_unique_idx
    ON public.tenants (slug);

CREATE INDEX tenants_business_category_idx
    ON public.tenants (business_category_id);

CREATE INDEX tenants_created_at_idx
    ON public.tenants (created_at DESC);


-- ============================================================
-- 3. TENANT ACCOUNTS
-- Represents the tenant's Bizkaar platform account.
-- ============================================================

CREATE TABLE public.tenant_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL,

    account_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    created_by_admin_id UUID,

    activated_at TIMESTAMPTZ,
    suspended_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,

    status_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tenant_accounts_tenant_unique
        UNIQUE (tenant_id),

    CONSTRAINT tenant_accounts_tenant_fk
        FOREIGN KEY (tenant_id)
        REFERENCES public.tenants(id)
        ON DELETE RESTRICT,

    CONSTRAINT tenant_accounts_admin_fk
        FOREIGN KEY (created_by_admin_id)
        REFERENCES public.admin_accounts(id)
        ON DELETE SET NULL,

    CONSTRAINT tenant_accounts_status_valid
        CHECK (
            account_status IN (
                'PENDING',
                'ACTIVE',
                'SUSPENDED',
                'CLOSED'
            )
        ),

    CONSTRAINT tenant_accounts_reason_valid
        CHECK (
            status_reason IS NULL
            OR LENGTH(TRIM(status_reason)) > 0
        ),

    CONSTRAINT tenant_accounts_activation_valid
        CHECK (
            activated_at IS NULL
            OR activated_at >= created_at
        ),

    CONSTRAINT tenant_accounts_suspension_valid
        CHECK (
            suspended_at IS NULL
            OR suspended_at >= created_at
        ),

    CONSTRAINT tenant_accounts_closure_valid
        CHECK (
            closed_at IS NULL
            OR closed_at >= created_at
        )
);

CREATE INDEX tenant_accounts_status_idx
    ON public.tenant_accounts (account_status);

CREATE INDEX tenant_accounts_created_at_idx
    ON public.tenant_accounts (created_at DESC);

CREATE INDEX tenant_accounts_admin_idx
    ON public.tenant_accounts (created_by_admin_id)
    WHERE created_by_admin_id IS NOT NULL;


-- ============================================================
-- 4. SUBSCRIPTION PLANS
-- Super Admin creates and manages subscription plans.
-- ============================================================

CREATE TABLE public.subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(150) NOT NULL,
    slug VARCHAR(160) NOT NULL,
    description TEXT,

    price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'PKR',

    billing_interval VARCHAR(20) NOT NULL,
    billing_interval_count INTEGER NOT NULL DEFAULT 1,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,

    display_order INTEGER NOT NULL DEFAULT 0,

    created_by_admin_id UUID
        REFERENCES public.admin_accounts(id)
        ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT subscription_plans_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT subscription_plans_slug_valid
        CHECK (
            slug = LOWER(slug)
            AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        ),

    CONSTRAINT subscription_plans_price_valid
        CHECK (price >= 0),

    CONSTRAINT subscription_plans_currency_valid
        CHECK (currency ~ '^[A-Z]{3}$'),

    CONSTRAINT subscription_plans_interval_valid
        CHECK (
            billing_interval IN (
                'MONTHLY',
                'YEARLY',
                'ONE_TIME'
            )
        ),

    CONSTRAINT subscription_plans_interval_count_valid
        CHECK (billing_interval_count > 0),

    CONSTRAINT subscription_plans_display_order_valid
        CHECK (display_order >= 0)
);

CREATE UNIQUE INDEX subscription_plans_slug_unique_idx
    ON public.subscription_plans (slug);

CREATE INDEX subscription_plans_public_active_idx
    ON public.subscription_plans (display_order)
    WHERE is_active = TRUE AND is_public = TRUE;

CREATE INDEX subscription_plans_created_by_admin_idx
    ON public.subscription_plans (created_by_admin_id)
    WHERE created_by_admin_id IS NOT NULL;


-- ============================================================
-- 5. TENANT SUBSCRIPTIONS
-- Stores current and historical tenant subscriptions.
-- ============================================================

CREATE TABLE public.tenant_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL,
    plan_id UUID NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    -- Commercial terms captured at subscription creation.
    price_snapshot NUMERIC(12, 2) NOT NULL,
    currency_snapshot VARCHAR(3) NOT NULL,

    billing_interval_snapshot VARCHAR(20) NOT NULL,
    billing_interval_count_snapshot INTEGER NOT NULL,

    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,

    trial_start TIMESTAMPTZ,
    trial_end TIMESTAMPTZ,

    activated_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tenant_subscriptions_tenant_fk
        FOREIGN KEY (tenant_id)
        REFERENCES public.tenants(id)
        ON DELETE RESTRICT,

    CONSTRAINT tenant_subscriptions_plan_fk
        FOREIGN KEY (plan_id)
        REFERENCES public.subscription_plans(id)
        ON DELETE RESTRICT,

    CONSTRAINT tenant_subscriptions_status_valid
        CHECK (
            status IN (
                'PENDING',
                'TRIALING',
                'ACTIVE',
                'PAST_DUE',
                'CANCELLED',
                'EXPIRED'
            )
        ),

    CONSTRAINT tenant_subscriptions_price_valid
        CHECK (price_snapshot >= 0),

    CONSTRAINT tenant_subscriptions_currency_valid
        CHECK (currency_snapshot ~ '^[A-Z]{3}$'),

    CONSTRAINT tenant_subscriptions_interval_valid
        CHECK (
            billing_interval_snapshot IN (
                'MONTHLY',
                'YEARLY',
                'ONE_TIME'
            )
        ),

    CONSTRAINT tenant_subscriptions_interval_count_valid
        CHECK (billing_interval_count_snapshot > 0),

    CONSTRAINT tenant_subscriptions_period_valid
        CHECK (
            current_period_end IS NULL
            OR current_period_start IS NULL
            OR current_period_end > current_period_start
        ),

    CONSTRAINT tenant_subscriptions_trial_valid
        CHECK (
            trial_end IS NULL
            OR trial_start IS NULL
            OR trial_end > trial_start
        )
);

CREATE INDEX tenant_subscriptions_tenant_created_idx
    ON public.tenant_subscriptions (tenant_id, created_at DESC);

CREATE INDEX tenant_subscriptions_status_idx
    ON public.tenant_subscriptions (status);

CREATE INDEX tenant_subscriptions_plan_idx
    ON public.tenant_subscriptions (plan_id);

-- Only one ongoing subscription per tenant.
CREATE UNIQUE INDEX tenant_subscriptions_one_active_idx
    ON public.tenant_subscriptions (tenant_id)
    WHERE status IN ('TRIALING', 'ACTIVE', 'PAST_DUE');


-- ============================================================
-- 6. UPDATED_AT AUTOMATION
-- Automatically updates updated_at on row modification.
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_bizkaar_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER tenant_business_categories_updated_at_trigger
BEFORE UPDATE ON public.tenant_business_categories
FOR EACH ROW
EXECUTE FUNCTION public.set_bizkaar_updated_at();

CREATE TRIGGER tenants_updated_at_trigger
BEFORE UPDATE ON public.tenants
FOR EACH ROW
EXECUTE FUNCTION public.set_bizkaar_updated_at();

CREATE TRIGGER tenant_accounts_updated_at_trigger
BEFORE UPDATE ON public.tenant_accounts
FOR EACH ROW
EXECUTE FUNCTION public.set_bizkaar_updated_at();

CREATE TRIGGER subscription_plans_updated_at_trigger
BEFORE UPDATE ON public.subscription_plans
FOR EACH ROW
EXECUTE FUNCTION public.set_bizkaar_updated_at();

CREATE TRIGGER tenant_subscriptions_updated_at_trigger
BEFORE UPDATE ON public.tenant_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.set_bizkaar_updated_at();


-- ============================================================
-- 7. DATABASE DOCUMENTATION
-- ============================================================

COMMENT ON TABLE public.tenant_business_categories IS
    'Platform-managed business category catalog. Category thumbnails are hosted on Cloudinary.';

COMMENT ON COLUMN public.tenant_business_categories.thumbnail_url IS
    'Cloudinary HTTPS URL for the category thumbnail image.';

COMMENT ON TABLE public.tenants IS
    'Business organizations and tenant workspaces within Bizkaar.';

COMMENT ON TABLE public.tenant_accounts IS
    'Platform-level account lifecycle records belonging to tenants.';

COMMENT ON TABLE public.subscription_plans IS
    'Subscription plans created and managed by Bizkaar platform administrators.';

COMMENT ON TABLE public.tenant_subscriptions IS
    'Tenant subscription lifecycle and historical commercial terms.';

COMMENT ON COLUMN public.tenant_subscriptions.price_snapshot IS
    'Agreed subscription price captured when the subscription is created.';

COMMENT ON COLUMN public.tenant_subscriptions.currency_snapshot IS
    'Currency agreed at subscription creation.';

COMMIT;

BEGIN;

CREATE OR REPLACE FUNCTION public.notify_admin_notification_created()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM pg_notify(
        'admin_notifications',
        json_build_object(
            'admin_id', NEW.admin_id,
            'notification_id', NEW.id
        )::text
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admin_notifications_created_trigger
ON public.admin_notifications;

CREATE TRIGGER admin_notifications_created_trigger
AFTER INSERT ON public.admin_notifications
FOR EACH ROW
EXECUTE FUNCTION public.notify_admin_notification_created();

COMMIT;


-- ============================================================
-- BIZKAAR TENANT MEMBERSHIPS
-- Tenant owners, administrators and members.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.tenant_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    tenant_id UUID NOT NULL,

    clerk_user_id VARCHAR(255),

    email VARCHAR(255) NOT NULL,

    first_name VARCHAR(100),
    last_name VARCHAR(100),

    role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',

    status VARCHAR(20) NOT NULL DEFAULT 'INVITED',

    clerk_invitation_id VARCHAR(255),

    invited_by_admin_id UUID,

    invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,

    suspended_at TIMESTAMPTZ,
    removed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tenant_memberships_tenant_fk
        FOREIGN KEY (tenant_id)
        REFERENCES public.tenants(id)
        ON DELETE RESTRICT,

    CONSTRAINT tenant_memberships_admin_fk
        FOREIGN KEY (invited_by_admin_id)
        REFERENCES public.admin_accounts(id)
        ON DELETE SET NULL,

    CONSTRAINT tenant_memberships_email_not_empty
        CHECK (LENGTH(TRIM(email)) > 0),

    CONSTRAINT tenant_memberships_role_valid
        CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),

    CONSTRAINT tenant_memberships_status_valid
        CHECK (
            status IN (
                'INVITED',
                'ACTIVE',
                'SUSPENDED',
                'REMOVED'
            )
        ),

    CONSTRAINT tenant_memberships_accepted_at_valid
        CHECK (
            accepted_at IS NULL
            OR accepted_at >= invited_at
        ),

    CONSTRAINT tenant_memberships_suspended_at_valid
        CHECK (
            suspended_at IS NULL
            OR suspended_at >= created_at
        ),

    CONSTRAINT tenant_memberships_removed_at_valid
        CHECK (
            removed_at IS NULL
            OR removed_at >= created_at
        )
);

-- Prevent duplicate membership invitations for the same email
-- inside one tenant, including case variations.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_memberships_tenant_email_unique_idx
    ON public.tenant_memberships (tenant_id, LOWER(email));

-- A Clerk identity can only have one membership per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_memberships_clerk_user_unique_idx
    ON public.tenant_memberships (tenant_id, clerk_user_id)
    WHERE clerk_user_id IS NOT NULL;

-- Clerk invitation IDs must not be duplicated.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_memberships_invitation_unique_idx
    ON public.tenant_memberships (clerk_invitation_id)
    WHERE clerk_invitation_id IS NOT NULL;

-- Only one non-removed OWNER per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_memberships_single_owner_idx
    ON public.tenant_memberships (tenant_id)
    WHERE role = 'OWNER' AND status <> 'REMOVED';

-- Common authorization and tenant-member queries.
CREATE INDEX IF NOT EXISTS tenant_memberships_tenant_status_idx
    ON public.tenant_memberships (tenant_id, status);

CREATE INDEX IF NOT EXISTS tenant_memberships_tenant_role_idx
    ON public.tenant_memberships (tenant_id, role);

CREATE INDEX IF NOT EXISTS tenant_memberships_clerk_user_idx
    ON public.tenant_memberships (clerk_user_id)
    WHERE clerk_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS tenant_memberships_created_at_idx
    ON public.tenant_memberships (created_at DESC);

COMMENT ON TABLE public.tenant_memberships IS
    'Tenant-level identity membership, ownership and role assignments.';

COMMENT ON COLUMN public.tenant_memberships.clerk_user_id IS
    'Verified Clerk user ID linked after identity verification.';

COMMENT ON COLUMN public.tenant_memberships.clerk_invitation_id IS
    'Clerk invitation identifier used to correlate owner/member invitations.';

COMMENT ON COLUMN public.tenant_memberships.role IS
    'Tenant-level role: OWNER, ADMIN or MEMBER.';

COMMENT ON COLUMN public.tenant_memberships.status IS
    'Membership lifecycle: INVITED, ACTIVE, SUSPENDED or REMOVED.';

COMMIT;
