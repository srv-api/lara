use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("events", |table| {
            table.integer("reserved_count").default(0);
        })
        .await?;

    tx.schema()
        .alter("event_zones", |table| {
            table.integer("reserved_count").default(0);
        })
        .await?;

    tx.query(
        "UPDATE events SET reserved_count = COALESCE((SELECT SUM(quantity)::integer FROM event_registrations WHERE event_registrations.event_id = events.id AND payment_status = 'pending'), 0)",
    )
    .statement()
    .await?;
    tx.query(
        "UPDATE event_zones SET reserved_count = COALESCE((SELECT SUM(quantity)::integer FROM event_registrations WHERE event_registrations.event_zone_id = event_zones.id AND payment_status = 'pending'), 0)",
    )
    .statement()
    .await?;

    Ok(())
}
