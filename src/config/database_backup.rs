use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct DatabaseBackupSettings {
    #[env("DB_BACKUP_PG_DUMP", default = "pg_dump")]
    pub pg_dump_path: String,
}
