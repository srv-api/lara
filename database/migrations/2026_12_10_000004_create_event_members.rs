use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS event_members_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("event_members", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('event_members_id_seq')"))
                .primary();
            table.string("event_id").length(32);
            table.string("user_id").length(32);
            table.enumeration("role", ["event_manager", "attendee_manager", "checkin_staff"]);
            table.string("invited_by").length(32).nullable();
            table.timestamps();
            table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.foreign(["invited_by"]).references("users", ["id"]).null_on_delete();
            table.unique(["event_id", "user_id"]);
            table.index(["user_id", "event_id"]);
        })
        .await
}
