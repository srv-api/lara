use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table.text("ticket_codes").nullable();
            table.text("checked_in_tickets").nullable();
        })
        .await
}
