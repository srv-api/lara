use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS event_invitations_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("event_invitations", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('event_invitations_id_seq')"))
                .primary();
            table.string("event_id").length(32);
            table.string("email").length(255);
            table.enumeration("role", ["event_manager", "attendee_manager", "checkin_staff"]);
            table.string("token_hash").unique();
            table.enumeration("status", ["pending", "accepted", "revoked", "expired"]);
            table.timestamp("expires_at");
            table.string("invited_by").length(32).nullable();
            table.timestamp("accepted_at").nullable();
            table.timestamps();
            table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.foreign(["invited_by"]).references("users", ["id"]).null_on_delete();
            table.index(["event_id", "status"]);
            table.index(["email", "status"]);
        })
        .await
}
