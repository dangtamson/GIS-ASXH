-- Repoint any foreign keys in bandoansinhcongdong that still reference stale schemas (gisasxh / public)
-- back to the matching tables inside bandoansinhcongdong.
DO $$
DECLARE
  rec RECORD;
  new_condef TEXT;
BEGIN
  FOR rec IN
    SELECT
      c.conname AS constraint_name,
      src_tbl.relname AS src_table,
      ref_ns.nspname AS ref_schema,
      ref_tbl.relname AS ref_table,
      pg_get_constraintdef(c.oid) AS condef
    FROM pg_constraint c
    JOIN pg_class src_tbl ON src_tbl.oid = c.conrelid
    JOIN pg_namespace src_ns ON src_ns.oid = src_tbl.relnamespace
    JOIN pg_class ref_tbl ON ref_tbl.oid = c.confrelid
    JOIN pg_namespace ref_ns ON ref_ns.oid = ref_tbl.relnamespace
    WHERE c.contype = 'f'
      AND src_ns.nspname = 'bandoansinhcongdong'
      AND ref_ns.nspname IN ('gisasxh', 'public')
      AND to_regclass(format('bandoansinhcongdong.%I', ref_tbl.relname)) IS NOT NULL
  LOOP
    new_condef := replace(
      rec.condef,
      format('REFERENCES %I.%I', rec.ref_schema, rec.ref_table),
      format('REFERENCES bandoansinhcongdong.%I', rec.ref_table)
    );
    -- Fallback when ref_schema was omitted in pg_get_constraintdef (e.g., public in search_path)
    IF new_condef = rec.condef THEN
      new_condef := replace(
        rec.condef,
        format('REFERENCES %I(', rec.ref_table),
        format('REFERENCES bandoansinhcongdong.%I(', rec.ref_table)
      );
    END IF;

    EXECUTE format(
      'ALTER TABLE bandoansinhcongdong.%I DROP CONSTRAINT %I',
      rec.src_table,
      rec.constraint_name
    );
    EXECUTE format(
      'ALTER TABLE bandoansinhcongdong.%I ADD CONSTRAINT %I %s NOT VALID',
      rec.src_table,
      rec.constraint_name,
      new_condef
    );
    BEGIN
      EXECUTE format(
        'ALTER TABLE bandoansinhcongdong.%I VALIDATE CONSTRAINT %I',
        rec.src_table,
        rec.constraint_name
      );
    EXCEPTION WHEN foreign_key_violation THEN
      -- Keep constraint enforced for all new writes even if legacy rows had orphaned IDs
      NULL;
    END;
  END LOOP;
END $$;
