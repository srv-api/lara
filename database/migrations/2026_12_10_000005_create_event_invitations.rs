use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("event_invitations", |table| {
            table.id();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table.string("email").length(255);
            table.enumeration("role", ["event_manager", "attendee_manager", "checkin_staff"]);
            table.string("token_hash").unique();
            table.enumeration("status", ["pending", "accepted", "revoked", "expired"]);
            table.timestamp("expires_at");
            table.foreign_id("invited_by").nullable().references("users").null_on_delete();
            table.timestamp("accepted_at").nullable();
            table.timestamps();
            table.index(["event_id", "status"]);
            table.index(["email", "status"]);
        })
        .await
}
