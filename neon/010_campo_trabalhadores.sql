-- Executar primeiro na branch QA, antes do deploy. Não altera visitas antigas.
BEGIN;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS worker_count integer CHECK (worker_count BETWEEN 0 AND 100000);
ALTER TABLE establishments ADD COLUMN IF NOT EXISTS discovery_key text;
ALTER TABLE establishments ALTER COLUMN cnpj DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ix_establishments_discovery_key ON establishments(discovery_key);
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.establishments'::regclass AND conname='establishments_provisional_identity_check') THEN
  ALTER TABLE establishments ADD CONSTRAINT establishments_provisional_identity_check CHECK (cnpj IS NOT NULL OR (source='field_discovery' AND discovery_key IS NOT NULL));
 END IF;
END $$;
COMMIT;
