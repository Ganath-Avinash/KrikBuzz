-- One AI/template commentary line per ball (filled asynchronously, never blocks the feed).
CREATE TABLE commentary (
  ball_id    bigint PRIMARY KEY REFERENCES balls(id) ON DELETE CASCADE,
  text       text NOT NULL,
  source     text NOT NULL DEFAULT 'ai' CHECK (source IN ('ai','template')),
  created_at timestamptz NOT NULL DEFAULT now()
);
