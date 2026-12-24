use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query(
        r#"
        CREATE OR REPLACE FUNCTION generate_custom_id(seq_name TEXT)
        RETURNS VARCHAR(32)
        LANGUAGE plpgsql
        AS $$
        DECLARE
            chars CONSTANT TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
            prefix TEXT := '';
            i INT;
            next_id BIGINT;
        BEGIN
            FOR i IN 1..7 LOOP
                prefix := prefix || substr(chars, floor(random() * 62)::INT + 1, 1);
            END LOOP;
            EXECUTE format('SELECT nextval(%L)', seq_name) INTO next_id;
            RETURN prefix || next_id::TEXT;
        END;
        $$;
        "#,
    )
    .statement()
    .await?;

    tx.query("CREATE SEQUENCE IF NOT EXISTS users_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("users", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('users_id_seq')"))
                .primary();
            table.string("name").unique();
            table.string("email").unique();
            table.timestamp("email_verified_at").nullable();
            table.string("password");
            table.remember_token();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("sessions", |table| {
            table.string("id").primary();
            table.string("user_id").length(32).nullable().index();
            table.string("ip_address").length(45).nullable();
            table.text("user_agent").nullable();
            table.long_text("payload");
            table.timestamp("last_activity").index();
        })
        .await
}

