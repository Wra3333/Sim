module.exports = sequelize => sequelize.query(`DO $$ BEGIN
  IF to_regclass('templates') IS NOT NULL THEN
    ALTER TABLE templates ADD COLUMN IF NOT EXISTS category varchar(100) NOT NULL DEFAULT '';
    ALTER TABLE templates ALTER COLUMN category SET DEFAULT '';
  END IF;
END $$;`);
