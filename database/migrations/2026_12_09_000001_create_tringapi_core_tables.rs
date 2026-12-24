use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    for sql in [
        "CREATE SEQUENCE IF NOT EXISTS personal_access_tokens_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS links_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS products_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS transactions_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS applications_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS allowed_domains_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS webhook_configs_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS api_logs_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS ratings_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS payment_accounts_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS subscriptions_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS startups_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS startup_upvotes_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS community_posts_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS community_post_votes_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS community_comments_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS community_comment_votes_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS obs_overlays_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS tips_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS events_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS event_zones_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS event_registrations_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS user_kycs_id_seq",
        "CREATE SEQUENCE IF NOT EXISTS event_withdrawals_id_seq",
    ] {
        tx.query(laravel::db::sqlx::AssertSqlSafe(sql.to_owned()))
            .statement()
            .await?;
    }

    tx.schema()
        .alter("users", |table| {
            table.string("Creator").nullable();
            table.string("google_id").nullable().unique();
            table.string("avatar").nullable();
            table.string("whatsapp").nullable();
            table.string("role").length(30).default("user");
            table.string("referral_code").length(20).nullable().unique();
            table.string("referred_by").length(32).nullable(); table.foreign(["referred_by"]).references("users", ["id"]).null_on_delete();
            table.string("theme").length(50).default("classic");
            table.string("custom_bg_color").nullable();
            table.string("custom_btn_color").nullable();
            table.string("custom_btn_text_color").nullable();
            table.string("button_shape").default("rounded");
        })
        .await?;

    tx.schema()
        .create("personal_access_tokens", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('personal_access_tokens_id_seq')")).primary();
            table.string("tokenable_type");
            table.string("tokenable_id").length(32);
            table.text("name");
            table.string("token").length(64).unique();
            table.text("abilities").nullable();
            table.timestamp("last_used_at").nullable();
            table.timestamp("expires_at").nullable().index();
            table.timestamps();
            table.index(["tokenable_type", "tokenable_id"]);
        })
        .await?;
    tx.schema()
        .create("links", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('links_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("title").length(100);
            table.string("slug").length(50).unique();
            table.text("url");
            table.string("description").length(255).nullable();
            table.string("thumbnail").nullable();
            table.timestamp("expires_at").nullable();
            table.big_integer("clicks").unsigned().default(0);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("products", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('products_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("name").length(150);
            table.decimal("price", 12, 2).default(0);
            table.text("description").nullable();
            table.string("image").nullable();
            table.text("url").nullable();
            table.string("button_text").length(50).default("Beli Sekarang");
            table.boolean("is_active").default(true);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("transactions", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('transactions_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("type").length(20);
            table.string("title");
            table.string("category").nullable();
            table.big_integer("amount").unsigned();
            table.date("transaction_date");
            table.text("note").nullable();
            table.timestamps();
            table.index(["user_id", "transaction_date"]);
            table.index(["user_id", "type"]);
        })
        .await?;

    tx.schema()
        .create("applications", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('applications_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("name");
            table.string("slug").unique();
            table.string("website_url").nullable();
            table.enumeration("platform", ["website", "android", "ios", "desktop", "other"]);
            table.string("public_key").unique();
            table.text("secret_key");
            table.string("secret_key_preview").length(30).nullable();
            table.enumeration("status", ["active", "inactive", "suspended"]).default("active");
            table.json("rating_config").nullable();
            table.timestamps();
            table.index("user_id");
        })
        .await?;

    tx.schema()
        .create("allowed_domains", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('allowed_domains_id_seq')")).primary();
            table.string("application_id").length(32); table.foreign(["application_id"]).references("applications", ["id"]).cascade_on_delete();
            table.string("domain");
            table.boolean("verified").default(false);
            table.string("verification_token").nullable();
            table.timestamp("verified_at").nullable();
            table.string("verification_error").nullable();
            table.timestamps();
            table.unique(["application_id", "domain"]);
        })
        .await?;

    tx.schema()
        .create("webhook_configs", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('webhook_configs_id_seq')")).primary();
            table.string("application_id").length(32); table.foreign(["application_id"]).references("applications", ["id"]).cascade_on_delete();
            table.string("endpoint_url").nullable();
            table.string("secret").nullable();
            table.json("events").nullable();
            table.boolean("enabled").default(false);
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("api_logs", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('api_logs_id_seq')")).primary();
            table.string("application_id").length(32); table.foreign(["application_id"]).references("applications", ["id"]).cascade_on_delete();
            table.string("method").length(10);
            table.string("endpoint");
            table.small_integer("status_code").unsigned();
            table.integer("response_time_ms").unsigned().default(0);
            table.string("ip_address").length(45).nullable();
            table.timestamps();
            table.index(["application_id", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("ratings", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('ratings_id_seq')")).primary();
            table.string("application_id").length(32); table.foreign(["application_id"]).references("applications", ["id"]).cascade_on_delete();
            table.string("reference_type").nullable();
            table.string("reference_id").nullable();
            table.string("external_user_id").nullable();
            table.string("external_user_name").nullable();
            table.string("external_user_email").nullable();
            table.integer("rating");
            table.text("comment").nullable();
            table.json("meta").nullable();
            table.string("ip_address").nullable();
            table.string("user_agent").nullable();
            table.timestamps();
            table.index(["application_id", "created_at"]);
            table.index(["application_id", "reference_type", "reference_id"]);
        })
        .await?;

    tx.schema()
        .create("payment_accounts", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('payment_accounts_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.enumeration("type", ["paypal", "bank"]);
            table.string("provider").nullable();
            table.string("account_identifier");
            table.string("account_name").nullable();
            table.boolean("is_primary").default(false);
            table.timestamps();
            table.unique(["user_id", "type"]);
        })
        .await?;

    tx.schema()
        .create("subscriptions", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('subscriptions_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("plan_name").length(50).default("Business Plan");
            table.decimal("amount", 8, 2).default(9.99);
            table.string("currency").length(3).default("USD");
            table.string("status").length(30).default("pending");
            table.string("payment_gateway").length(20).default("paypal");
            table.string("paypal_order_id").nullable().index();
            table.string("paypal_capture_id").nullable().index();
            table.string("payer_id").nullable();
            table.string("payer_email").nullable();
            table.json("payment_details").nullable();
            table.timestamp("starts_at").nullable();
            table.timestamp("expires_at").nullable();
            table.timestamps();
            table.index(["user_id", "status"]);
        })
        .await?;

    tx.schema()
        .create("startups", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('startups_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("name").length(150);
            table.string("slug").length(160).unique();
            table.string("tagline").length(255);
            table.text("description").nullable();
            table.string("website_url").length(500);
            table.string("logo_url").length(500).nullable();
            table.string("category").length(60).default("SaaS");
            table.enumeration("status", ["pending", "approved", "rejected"]).default("approved");
            table.boolean("is_featured").default(false);
            table.integer("upvotes_count").unsigned().default(0);
            table.integer("views_count").unsigned().default(0);
            table.timestamp("launched_at").nullable();
            table.timestamps();
            table.index(["status", "launched_at"]);
            table.index(["is_featured", "upvotes_count"]);
        })
        .await?;

    tx.schema()
        .create("startup_upvotes", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('startup_upvotes_id_seq')")).primary();
            table.string("startup_id").length(32); table.foreign(["startup_id"]).references("startups", ["id"]).cascade_on_delete();
            table.string("user_id").length(32).nullable(); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("ip_address").length(45).nullable();
            table.timestamps();
            table.unique(["startup_id", "user_id", "ip_address"]);
        })
        .await?;

    tx.schema()
        .create("community_posts", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('community_posts_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("title").length(255);
            table.string("slug").length(260).unique();
            table.text("body");
            table.string("category").length(50).default("Discussion");
            table.integer("score").default(1);
            table.integer("upvotes_count").unsigned().default(1);
            table.integer("downvotes_count").unsigned().default(0);
            table.integer("comments_count").unsigned().default(0);
            table.integer("views_count").unsigned().default(0);
            table.boolean("is_pinned").default(false);
            table.timestamps();
            table.index(["category", "created_at"]);
            table.index(["score", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("community_post_votes", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('community_post_votes_id_seq')")).primary();
            table.string("post_id").length(32); table.foreign(["post_id"]).references("community_posts", ["id"]).cascade_on_delete();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.tiny_integer("vote");
            table.timestamps();
            table.unique(["post_id", "user_id"]);
        })
        .await?;

    tx.schema()
        .create("community_comments", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('community_comments_id_seq')")).primary();
            table.string("post_id").length(32); table.foreign(["post_id"]).references("community_posts", ["id"]).cascade_on_delete();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("parent_id").length(32).nullable(); table.foreign(["parent_id"]).references("community_comments", ["id"]).cascade_on_delete();
            table.text("body");
            table.integer("score").default(1);
            table.integer("upvotes_count").unsigned().default(1);
            table.integer("downvotes_count").unsigned().default(0);
            table.timestamps();
            table.index(["post_id", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("community_comment_votes", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('community_comment_votes_id_seq')")).primary();
            table.string("comment_id").length(32); table.foreign(["comment_id"]).references("community_comments", ["id"]).cascade_on_delete();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.tiny_integer("vote");
            table.timestamps();
            table.unique(["comment_id", "user_id"]);
        })
        .await?;

    tx.schema()
        .create("obs_overlays", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('obs_overlays_id_seq')")).primary();
            table.string("user_id").length(32).unique(); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("token").length(64).unique();
            table.string("theme").length(30).default("dark");
            table.string("layout").length(30).default("card");
            table.string("accent_color").length(20).default("#171717");
            table.string("position").length(30).default("bottom-left");
            table.string("status_badge").length(40).nullable().default("LIVE");
            table.string("headline").length(120).nullable();
            table.string("subtext").length(200).nullable();
            table.text("ticker_text").nullable();
            table.boolean("show_Creator").default(true);
            table.boolean("show_links").default(true);
            table.boolean("show_qr").default(true);
            table.boolean("show_ticker").default(false);
            table.boolean("show_goal").default(false);
            table.string("goal_title").length(100).nullable();
            table.integer("goal_current").unsigned().default(0);
            table.integer("goal_target").unsigned().default(100);
            table.boolean("media_share_enabled").default(false);
            table.json("media_share_types").nullable();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("tips", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('tips_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("order_id").length(64).unique();
            table.string("donor_name").length(100).default("Anonymous");
            table.string("donor_email").length(150).nullable();
            table.integer("amount").unsigned();
            table.text("message").nullable();
            table.string("payment_type").length(40).default("qris");
            table.string("status").length(30).default("pending");
            table.string("snap_token").nullable();
            table.string("snap_redirect_url").length(500).nullable();
            table.string("media_type").length(30).nullable();
            table.string("media_url").length(500).nullable();
            table.integer("media_start_seconds").unsigned().nullable();
            table.integer("media_duration_seconds").unsigned().nullable();
            table.boolean("is_priority").default(false).index();
            table.text("qr_string").nullable();
            table.string("qr_url").nullable();
            table.boolean("shown_on_overlay").default(false);
            table.timestamp("shown_at").nullable();
            table.json("raw_response").nullable();
            table.timestamps();
            table.index(["user_id", "status", "shown_on_overlay"]);
        })
        .await?;

    tx.schema()
        .create("events", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('events_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("title").length(160);
            table.string("slug").length(180).unique();
            table.string("tagline").length(255);
            table.text("description").nullable();
            table.string("category").length(60).default("Workshop");
            table.enumeration("event_type", ["online", "offline", "hybrid"]).default("online");
            table.timestamp("starts_at");
            table.timestamp("ends_at").nullable();
            table.string("timezone").length(60).default("Asia/Jakarta");
            table.string("location").length(255).nullable();
            table.string("meeting_url").length(500).nullable();
            table.string("banner_url").length(500).nullable();
            table.string("organizer_name").length(120).nullable();
            table.string("organizer_contact").length(160).nullable();
            table.integer("capacity").unsigned().nullable();
            table.boolean("is_free").default(true);
            table.decimal("ticket_price", 12, 2).default(0);
            table.enumeration("status", ["published", "draft", "cancelled"]).default("published");
            table.integer("registrations_count").unsigned().default(0);
            table.integer("views_count").unsigned().default(0);
            table.string("age_restriction").length(20).default("all");
            table.integer("min_age").unsigned().nullable();
            table.integer("max_age").unsigned().nullable();
            table.boolean("require_id_verification").default(false);
            table.string("seating_mode").length(30).default("free_seating");
            table.string("venue_name").nullable();
            table.string("city").length(100).nullable();
            table.string("maps_url").length(500).nullable();
            table.timestamp("sales_starts_at").nullable();
            table.timestamp("sales_ends_at").nullable();
            table.integer("max_tickets_per_order").unsigned().default(5);
            table.boolean("is_refundable").default(false);
            table.string("visibility").length(20).default("public");
            table.string("dress_code").length(100).nullable();
            table.text("terms_conditions").nullable();
            table.string("tags").length(255).nullable();
            table.timestamps();
            table.index(["status", "starts_at"]);
            table.index(["category", "event_type"]);
        })
        .await?;

    tx.schema()
        .create("event_zones", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('event_zones_id_seq')")).primary();
            table.string("event_id").length(32); table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.string("name").length(100);
            table.string("seating_type").length(30).default("seated");
            table.decimal("price", 12, 2).default(0);
            table.integer("capacity").unsigned().nullable();
            table.integer("registered_count").unsigned().default(0);
            table.string("seat_prefix").length(20).nullable();
            table.integer("seat_start").nullable();
            table.string("description").length(255).nullable();
            table.string("badge_color").length(20).default("#0f172a");
            table.integer("sort_order").unsigned().default(0);
            table.boolean("is_active").default(true);
            table.timestamps();
            table.index(["event_id", "sort_order"]);
        })
        .await?;

    tx.schema()
        .create("event_registrations", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('event_registrations_id_seq')")).primary();
            table.string("event_id").length(32); table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.string("user_id").length(32).nullable(); table.foreign(["user_id"]).references("users", ["id"]).null_on_delete();
            table.string("event_zone_id").length(32).nullable(); table.foreign(["event_zone_id"]).references("event_zones", ["id"]).null_on_delete();
            table.string("zone_name").length(100).nullable();
            table.integer("quantity").unsigned().default(1);
            table.decimal("unit_price", 12, 2).default(0);
            table.decimal("total_amount", 12, 2).default(0);
            table.string("seat_numbers").length(255).nullable();
            table.string("name").length(120);
            table.string("email").length(160);
            table.string("phone").length(40).nullable();
            table.integer("attendee_age").unsigned().nullable();
            table.text("notes").nullable();
            table.string("ticket_code").length(32).unique();
            table.string("status").length(30).default("confirmed");
            table.timestamp("checked_in_at").nullable();
            table.string("order_id").length(64).nullable().unique();
            table.string("payment_status").length(30).default("paid");
            table.string("payment_type").length(40).nullable();
            table.string("snap_token").nullable();
            table.string("snap_redirect_url").length(500).nullable();
            table.text("qr_string").nullable();
            table.string("qr_url").length(500).nullable();
            table.timestamp("paid_at").nullable();
            table.json("payment_raw_response").nullable();
            table.timestamps();
            table.unique(["event_id", "email"]);
        })
        .await?;

    tx.schema()
        .create("user_kycs", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('user_kycs_id_seq')")).primary();
            table.string("user_id").length(32).unique(); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("full_name");
            table.string("nik").unique();
            table.string("ktp_path");
            table.string("npwp_number").unique();
            table.string("npwp_path");
            table.string("phone").nullable();
            table.text("address").nullable();
            table.enumeration("status", ["pending", "approved", "rejected"]).default("pending").index();
            table.text("rejection_reason").nullable();
            table.string("reviewed_by").length(32).nullable(); table.foreign(["reviewed_by"]).references("users", ["id"]).null_on_delete();
            table.string("face_path").nullable();
            table.timestamp("submitted_at").nullable();
            table.timestamp("reviewed_at").nullable();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("event_withdrawals", |table| {
            table.string("id").length(32).default(db::raw!("generate_custom_id('event_withdrawals_id_seq')")).primary();
            table.string("user_id").length(32); table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.string("event_id").length(32); table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.big_integer("amount").unsigned();
            table.string("bank_provider").length(100);
            table.string("bank_account_identifier").length(50);
            table.string("bank_account_name").length(255);
            table.string("status").length(20).default("pending");
            table.text("admin_note").nullable();
            table.timestamp("processed_at").nullable();
            table.timestamps();
            table.index(["user_id", "status"]);
            table.index(["event_id", "status"]);
        })
        .await?;

    Ok(())
}



