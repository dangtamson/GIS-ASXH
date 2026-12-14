-- Fix roles.id sequence so it belongs to bandoansinhcongdong schema instead of gisasxh.roles_id_seq
CREATE SEQUENCE IF NOT EXISTS bandoansinhcongdong.roles_id_seq;

SELECT setval(
  'bandoansinhcongdong.roles_id_seq',
  GREATEST(COALESCE((SELECT MAX(id) FROM bandoansinhcongdong.roles), 1), 1),
  true
);

ALTER TABLE bandoansinhcongdong.roles
  ALTER COLUMN id SET DEFAULT nextval('bandoansinhcongdong.roles_id_seq'::regclass);

ALTER SEQUENCE bandoansinhcongdong.roles_id_seq
  OWNED BY bandoansinhcongdong.roles.id;
