-- Bale public-source ingestion, media metadata, and hybrid editorial priority.
ALTER TABLE posts ADD COLUMN media_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE posts ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal';
UPDATE settings SET value='hybrid' WHERE key='publish_mode' AND value='manual';
