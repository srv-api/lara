use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table.decimal("service_fee", 12, 2).default(0);
            table.decimal("payable_amount", 12, 2).default(0);
        })
        .await?;

    tx.query("UPDATE event_registrations SET payable_amount = total_amount")
        .statement()
        .await?;

    Ok(())
}
