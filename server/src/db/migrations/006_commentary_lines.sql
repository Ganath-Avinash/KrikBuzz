-- AI-written lines per kind of delivery, with {batter}/{bowler}/{dismissed} placeholders.
-- Stored so a restart does not spend LLM quota again.
CREATE TABLE commentary_lines (
  kind text NOT NULL,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, text)
);
ALTER TABLE commentary DROP CONSTRAINT commentary_source_check;
ALTER TABLE commentary ADD CONSTRAINT commentary_source_check CHECK (source IN ('ai','ai-bank','template'));
