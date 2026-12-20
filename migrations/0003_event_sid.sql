-- The visit id the page sends with every event ({name, path, props, sid}).
-- Empty in aggregate measurement mode; 16 hex only after session consent.
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
