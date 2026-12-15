-- Runs once, when the PostgreSQL volume is created.
-- pg_trgm: approximate search in the catalogue (track and artist names).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
