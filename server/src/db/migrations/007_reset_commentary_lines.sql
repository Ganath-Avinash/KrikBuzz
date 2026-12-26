-- The first set of AI-written lines had contradictions ("swings and misses" for two runs).
-- Drop that cache; the server writes a reviewed set again at startup.
DELETE FROM commentary_lines;
