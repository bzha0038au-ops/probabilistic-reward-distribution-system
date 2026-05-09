-- deploy-plan: expand
-- rollback-plan: reversible_sql
-- blast-radius: medium

SELECT pg_catalog.set_config('search_path', 'public', false);

CREATE TABLE IF NOT EXISTS "tiktok_players" (
  "id" serial PRIMARY KEY,
  "open_id" varchar(128) NOT NULL,
  "client_key" varchar(255),
  "locale" varchar(8),
  "display_name" varchar(255),
  "avatar_url" varchar(512),
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_oauth_tokens" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "access_token_ciphertext" varchar(1024) NOT NULL,
  "refresh_token_ciphertext" varchar(1024) NOT NULL,
  "access_token_expires_at" timestamp with time zone NOT NULL,
  "refresh_token_expires_at" timestamp with time zone NOT NULL,
  "token_type" varchar(32) NOT NULL DEFAULT 'Bearer',
  "scope" varchar(255),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_sessions" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "jti" varchar(64) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'active',
  "ip" varchar(64),
  "user_agent" varchar(255),
  "expires_at" timestamp with time zone NOT NULL,
  "last_seen_at" timestamp with time zone NOT NULL DEFAULT now(),
  "revoked_at" timestamp with time zone,
  "revoked_reason" varchar(120),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_wallets" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "landing_cash" integer NOT NULL DEFAULT 100,
  "run_vault" integer,
  "scratch_card_coins" integer NOT NULL DEFAULT 100,
  "slot_coins" integer NOT NULL DEFAULT 100,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_story_state" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "run_count" integer NOT NULL DEFAULT 0,
  "best_take" integer NOT NULL DEFAULT 0,
  "last_ending" varchar(120) NOT NULL DEFAULT 'lastEndingWalkAwayMoney',
  "story_day" integer NOT NULL DEFAULT 1,
  "hub_engagement" jsonb NOT NULL,
  "active_context_kind" varchar(24) NOT NULL DEFAULT 'home',
  "active_run_id" integer,
  "active_scratch_card_id" integer,
  "active_slot_spin_id" integer,
  "active_off_books_run_id" integer,
  "active_blackjack_session_id" integer,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_story_journal" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "ended_day" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_notifications" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "type" varchar(16) NOT NULL,
  "message_key" varchar(160) NOT NULL,
  "action" varchar(24) NOT NULL,
  "consumed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_market_rotations" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "story_day" integer NOT NULL,
  "deals" jsonb NOT NULL,
  "taken_deal_ids" jsonb NOT NULL,
  "last_result" jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_pending_buffs" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "kind" varchar(32) NOT NULL,
  "consumes_on" varchar(16) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'active',
  "source_deal_id" varchar(32),
  "consumed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_runs" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "stage" varchar(24) NOT NULL DEFAULT 'ticket',
  "run_count_snapshot" integer NOT NULL,
  "story_day_snapshot" integer NOT NULL,
  "scratch_total" integer NOT NULL DEFAULT 20,
  "rex_stake" integer NOT NULL DEFAULT 0,
  "last_ending" varchar(120),
  "boss_loan" jsonb,
  "ticket" jsonb NOT NULL,
  "closed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_scratch_cards" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "run_id" integer,
  "phase" varchar(24) NOT NULL DEFAULT 'shop',
  "sku" varchar(16),
  "panel_symbols" jsonb,
  "result" jsonb,
  "base_payout" integer NOT NULL DEFAULT 0,
  "final_payout" integer NOT NULL DEFAULT 0,
  "scratch_ratio" numeric(5, 4) NOT NULL DEFAULT '0',
  "settled_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_slot_spins" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "phase" varchar(24) NOT NULL DEFAULT 'ready',
  "bet" integer NOT NULL,
  "committed_bet" integer,
  "locked_symbols" jsonb,
  "locked_tier" varchar(16),
  "pending_payout_coins" integer NOT NULL DEFAULT 0,
  "final_payout_coins" integer NOT NULL DEFAULT 0,
  "used_free_spin" boolean NOT NULL DEFAULT false,
  "settled_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_off_books_runs" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "phase" varchar(16) NOT NULL DEFAULT 'board',
  "heat" numeric(3, 1) NOT NULL DEFAULT '0',
  "selected_id" varchar(128),
  "jobs" jsonb NOT NULL,
  "current_job" jsonb,
  "last_settlement" jsonb,
  "psych" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_spill_rounds" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "metrics" jsonb NOT NULL,
  "result" varchar(16) NOT NULL,
  "multiplier" numeric(6, 2) NOT NULL,
  "base_reward" integer NOT NULL,
  "final_reward" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_blackjack_sessions" (
  "id" serial PRIMARY KEY,
  "public_id" varchar(128) NOT NULL,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "status" varchar(16) NOT NULL DEFAULT 'active',
  "venue_phase" varchar(16) NOT NULL DEFAULT 'lobby',
  "phase" varchar(24) NOT NULL DEFAULT 'betting',
  "session_snapshot" jsonb NOT NULL,
  "closed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tiktok_idempotency_keys" (
  "id" serial PRIMARY KEY,
  "player_id" integer NOT NULL REFERENCES "tiktok_players"("id") ON DELETE cascade,
  "route_key" varchar(120) NOT NULL,
  "idempotency_key" varchar(255) NOT NULL,
  "request_hash" varchar(128) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'in_progress',
  "resource_type" varchar(64),
  "resource_id" varchar(128),
  "response" jsonb,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_players_open_id_unique"
  ON "tiktok_players" ("open_id");
CREATE INDEX IF NOT EXISTS "tiktok_players_updated_idx"
  ON "tiktok_players" ("updated_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_oauth_tokens_player_unique"
  ON "tiktok_oauth_tokens" ("player_id");
CREATE INDEX IF NOT EXISTS "tiktok_oauth_tokens_access_exp_idx"
  ON "tiktok_oauth_tokens" ("access_token_expires_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_sessions_jti_unique"
  ON "tiktok_sessions" ("jti");
CREATE INDEX IF NOT EXISTS "tiktok_sessions_player_status_idx"
  ON "tiktok_sessions" ("player_id", "status", "updated_at");
CREATE INDEX IF NOT EXISTS "tiktok_sessions_expires_idx"
  ON "tiktok_sessions" ("expires_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_wallets_player_unique"
  ON "tiktok_wallets" ("player_id");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_story_state_player_unique"
  ON "tiktok_story_state" ("player_id");
CREATE INDEX IF NOT EXISTS "tiktok_story_state_player_context_idx"
  ON "tiktok_story_state" ("player_id", "active_context_kind");

CREATE INDEX IF NOT EXISTS "tiktok_story_journal_player_created_idx"
  ON "tiktok_story_journal" ("player_id", "created_at");

CREATE INDEX IF NOT EXISTS "tiktok_notifications_player_created_idx"
  ON "tiktok_notifications" ("player_id", "created_at");
CREATE INDEX IF NOT EXISTS "tiktok_notifications_player_pending_idx"
  ON "tiktok_notifications" ("player_id", "consumed_at", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_market_rotations_player_day_unique"
  ON "tiktok_market_rotations" ("player_id", "story_day");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_pending_buffs_public_id_unique"
  ON "tiktok_pending_buffs" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_pending_buffs_player_status_idx"
  ON "tiktok_pending_buffs" ("player_id", "status", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_runs_public_id_unique"
  ON "tiktok_runs" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_runs_player_active_idx"
  ON "tiktok_runs" ("player_id", "closed_at", "updated_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_scratch_cards_public_id_unique"
  ON "tiktok_scratch_cards" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_scratch_cards_player_created_idx"
  ON "tiktok_scratch_cards" ("player_id", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_slot_spins_public_id_unique"
  ON "tiktok_slot_spins" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_slot_spins_player_created_idx"
  ON "tiktok_slot_spins" ("player_id", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_off_books_runs_public_id_unique"
  ON "tiktok_off_books_runs" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_off_books_runs_player_created_idx"
  ON "tiktok_off_books_runs" ("player_id", "created_at");

CREATE INDEX IF NOT EXISTS "tiktok_spill_rounds_player_created_idx"
  ON "tiktok_spill_rounds" ("player_id", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_blackjack_sessions_public_id_unique"
  ON "tiktok_blackjack_sessions" ("public_id");
CREATE INDEX IF NOT EXISTS "tiktok_blackjack_sessions_player_status_idx"
  ON "tiktok_blackjack_sessions" ("player_id", "status", "updated_at");

CREATE UNIQUE INDEX IF NOT EXISTS "tiktok_idempotency_player_route_key_unique"
  ON "tiktok_idempotency_keys" ("player_id", "route_key", "idempotency_key");
CREATE INDEX IF NOT EXISTS "tiktok_idempotency_expires_idx"
  ON "tiktok_idempotency_keys" ("expires_at");

SELECT pg_catalog.set_config('search_path', '', false);
