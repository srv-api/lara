use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("event_members", |table| {
            table.id();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.enumeration("role", ["event_manager", "attendee_manager", "checkin_staff"]);
            table.foreign_id("invited_by").nullable().references("users").null_on_delete();
            table.timestamps();
            table.unique(["event_id", "user_id"]);
            table.index(["user_id", "event_id"]);
        })
        .await
}
