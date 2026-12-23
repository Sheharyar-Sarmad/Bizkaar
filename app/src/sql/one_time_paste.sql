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
