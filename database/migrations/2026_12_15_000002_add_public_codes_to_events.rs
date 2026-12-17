use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("events", |table| {
            table.string("public_code").length(5).nullable();
        })
        .await?;

    tx.query(
        "WITH numbered AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS position FROM events) UPDATE events SET public_code = LPAD((10000 + ((numbered.position * 7919) % 90000))::text, 5, '0') FROM numbered WHERE events.id = numbered.id",
    )
    .statement()
    .await?;
    tx.query("ALTER TABLE events ALTER COLUMN public_code SET NOT NULL")
        .statement()
        .await?;
    tx.schema()
        .alter("events", |table| {
            table.unique(["public_code"]);
        })
        .await?;

    Ok(())
}
