use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("event_promo_codes", |table| {
            table.id();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table.string("campaign_name").length(100);
            table.string("code").length(36).unique();
            table.enumeration("discount_type", ["percent", "fixed"]);
            table.decimal("discount_value", 12, 2);
            table.string("attendee_name").length(100).nullable();
            table.string("attendee_phone").length(30).nullable();
            table.timestamp("used_at").nullable();
            table.timestamps();
            table.index(["event_id", "used_at"]);
        })
        .await
}
