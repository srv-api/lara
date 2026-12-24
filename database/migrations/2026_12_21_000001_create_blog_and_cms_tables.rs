use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS blog_posts_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("blog_posts", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('blog_posts_id_seq')"))
                .primary();
            table.string("slug").unique();
            table.string("category").default("Panduan event");
            table.string("title");
            table.text("excerpt");
            table.text("content");
            table.string("image_url").nullable();
            table.string("read_time").default("4 menit baca");
            table.string("published_label").default("21 Desember 2026");
            table.boolean("is_published").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();
            table.index(["is_published", "sort_order"]);
        })
        .await?;

    tx.query("CREATE SEQUENCE IF NOT EXISTS cms_pages_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("cms_pages", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('cms_pages_id_seq')"))
                .primary();
            table.string("slug").unique();
            table.string("title");
            table.text("intro");
            table.text("content");
            table.string("updated_label").nullable();
            table.boolean("is_published").default(true);
            table.timestamps();
        })
        .await
}
