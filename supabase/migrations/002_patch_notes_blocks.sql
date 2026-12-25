-- Patch notes come from Blizzard's article list and are stored as plain text blocks.
-- Run once in the SQL editor, after 001_schema.sql and before deploying the new code.

alter table public.patch_notes
  add column published_at timestamptz,
  add column blocks jsonb,
  add column content_hash text;

-- The old scraper's columns are no longer written
alter table public.patch_notes
  alter column date drop not null,
  alter column battlegrounds_changes drop not null;

-- Rows from the old scraper keep published_at = null, so the site hides them.
-- To remove them for good, once the new sync has run:
-- delete from public.patch_notes where published_at is null;
