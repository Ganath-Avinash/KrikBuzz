CREATE TABLE matches (
  id           text PRIMARY KEY,
  title        text NOT NULL,
  team_a       text NOT NULL,
  team_b       text NOT NULL,
  total_overs  int  NOT NULL DEFAULT 10,
  status       text NOT NULL DEFAULT 'live' CHECK (status IN ('live','completed')),
  cycle        int  NOT NULL DEFAULT 1,           -- the demo match replays forever; seq keeps growing across cycles
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE balls (
  id             bigserial PRIMARY KEY,
  match_id       text NOT NULL REFERENCES matches(id),
  seq            int  NOT NULL,                    -- per-match, strictly increasing, gap-free
  cycle          int  NOT NULL,
  innings        int  NOT NULL CHECK (innings IN (1,2)),
  over           int  NOT NULL,                    -- 0-based over index (first over = 0)
  ball_in_over   int  NOT NULL,                    -- legal balls bowled in this over, including this one
  batter         text NOT NULL,
  bowler         text NOT NULL,
  runs_bat       int  NOT NULL DEFAULT 0,
  extras         int  NOT NULL DEFAULT 0,
  extra_type     text CHECK (extra_type IN ('wd','nb','b','lb')),
  is_legal       boolean NOT NULL,
  wicket         boolean NOT NULL DEFAULT false,
  wicket_kind    text,
  dismissed      text,
  innings_end    boolean NOT NULL DEFAULT false,
  -- innings totals AFTER this ball (so every ball is self-describing)
  inn_runs       int NOT NULL,
  inn_wickets    int NOT NULL,
  inn_legal      int NOT NULL,
  target         int,                              -- set during innings 2
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, seq)
);
CREATE INDEX balls_match_cycle ON balls (match_id, cycle, innings, over);
