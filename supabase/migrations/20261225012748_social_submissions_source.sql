-- Third migration. Where a submission came from: the public form, or scripts/discover-socials.mjs
-- (auto:category | auto:vod | auto:clip).

alter table public.social_submissions
  add column source text not null default 'form';
