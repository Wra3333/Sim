module.exports = db => db.query("ALTER TABLE IF EXISTS equipment ADD COLUMN IF NOT EXISTS extra_photos varchar(500)[] NOT NULL DEFAULT '{}'");
