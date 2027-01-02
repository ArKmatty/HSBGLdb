-- One row per region and day with the rating at top 1/10/50/100/200/500 (MMR_RANKS).
-- History is purged after 30 days; these rows are kept.
create table public.mmr_daily (
  region text not null,
  day date not null,
  season integer not null,
  ratings integer[] not null,
  primary key (region, day)
);

alter table public.mmr_daily enable row level security;
grant select, insert, update, delete on public.mmr_daily to service_role;
