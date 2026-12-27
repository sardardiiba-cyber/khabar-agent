-- One-time atomic claim ledger for contact introduction sends.
CREATE TABLE IF NOT EXISTS contact_intro_claims (
  contact_id INTEGER PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('sending','sent','failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);
