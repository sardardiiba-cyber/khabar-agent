CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'rss',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER,
  source_title TEXT,
  source_url TEXT NOT NULL UNIQUE,
  content_hash TEXT NOT NULL UNIQUE,
  title TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at TEXT,
  FOREIGN KEY(source_id) REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings(key, value) VALUES
 ('channel_name', 'نام کانال خبری شما'),
 ('channel_link', 'https://eitaa.com/your_channel'),
 ('signature', '📡 خبرهای مهم را از کانال ما دنبال کنید'),
 ('poll_minutes', '3'),
 ('daily_limit', '0');


-- Per-messenger delivery ledger. Safe to run on an existing database.
CREATE TABLE IF NOT EXISTS deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  platform TEXT NOT NULL CHECK(platform IN ('eitaa','bale','rubika')),
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, platform),
  FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE
);

INSERT OR IGNORE INTO settings(key,value) VALUES
 ('publish_mode','manual'),
 ('eitaa_enabled','0'),('bale_enabled','0'),('rubika_enabled','0'),
 ('eitaa_chat_id',''),('bale_chat_id',''),('rubika_chat_id',''),
 ('eitaa_signature',''),('bale_signature',''),('rubika_signature',''),
 ('eitaa_channel_link',''),('bale_channel_link',''),('rubika_channel_link','');


-- Inbox bridge: accepts normalized inbound events from a trusted, authorized connector.
CREATE TABLE IF NOT EXISTS inbox_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  external_id TEXT NOT NULL UNIQUE,
  chat_id TEXT,
  sender_id TEXT,
  sender_name TEXT,
  message_text TEXT NOT NULL,
  source_name TEXT NOT NULL DEFAULT 'eitaa-bridge',
  status TEXT NOT NULL DEFAULT 'received',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- Contacts who explicitly agreed to receive a channel introduction.
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  opted_in INTEGER NOT NULL DEFAULT 0 CHECK(opted_in IN (0,1)),
  consent_note TEXT NOT NULL,
  consent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  intro_sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- Atomic one-time claims prevent concurrent duplicate channel introductions.
CREATE TABLE IF NOT EXISTS contact_intro_claims (
  contact_id INTEGER PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('sending','sent','failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);
