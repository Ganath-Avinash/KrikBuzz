CREATE TABLE predictions (
  id         bigserial PRIMARY KEY,
  user_id    int  NOT NULL REFERENCES users(id),
  match_id   text NOT NULL REFERENCES matches(id),
  cycle      int  NOT NULL,
  innings    int  NOT NULL CHECK (innings IN (1,2)),
  over       int  NOT NULL CHECK (over >= 0),
  bucket     text NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
  points     int,                       -- NULL until the over is scored
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, match_id, cycle, innings, over)   -- one prediction per fan per over, enforced by the DB
);
CREATE INDEX predictions_board ON predictions (match_id, user_id);

-- Marker that an over has been scored, so scoring is idempotent (safe to retry / run twice).
CREATE TABLE over_results (
  match_id  text NOT NULL REFERENCES matches(id),
  cycle     int  NOT NULL,
  innings   int  NOT NULL,
  over      int  NOT NULL,
  runs      int  NOT NULL,
  bucket    text NOT NULL,
  scored_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, cycle, innings, over)
);
