CREATE TABLE chat_messages (
  id         bigserial PRIMARY KEY,
  match_id   text NOT NULL REFERENCES matches(id),
  user_id    int  NOT NULL REFERENCES users(id),
  text       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_match_id ON chat_messages (match_id, id DESC);

-- Audit trail of every moderation decision (allowed and blocked).
CREATE TABLE moderation_log (
  id         bigserial PRIMARY KEY,
  match_id   text,
  user_id    int,
  text       text NOT NULL,
  verdict    text NOT NULL CHECK (verdict IN ('allow','block')),
  reason     text,
  source     text NOT NULL,            -- 'blocklist' | 'llm' | 'local-only'
  created_at timestamptz NOT NULL DEFAULT now()
);
