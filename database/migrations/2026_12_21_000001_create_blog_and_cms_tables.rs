use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("blog_posts", |table| {
            table.id();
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

    tx.schema()
        .create("cms_pages", |table| {
            table.id();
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
