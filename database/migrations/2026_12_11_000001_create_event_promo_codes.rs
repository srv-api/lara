use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS event_promo_codes_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("event_promo_codes", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('event_promo_codes_id_seq')"))
                .primary();
            table.string("event_id").length(32);
            table.string("campaign_name").length(100);
            table.string("code").length(36).unique();
            table.enumeration("discount_type", ["percent", "fixed"]);
            table.decimal("discount_value", 12, 2);
            table.string("attendee_name").length(100).nullable();
            table.string("attendee_phone").length(30).nullable();
            table.timestamp("used_at").nullable();
            table.timestamps();
            table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.index(["event_id", "used_at"]);
        })
        .await
}
