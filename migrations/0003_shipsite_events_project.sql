-- Every shipsite_events row is stamped with the deployment's fixed Shipsite
-- project id (the Worker's SHIPSITE_PROJECT_ID var, prj_340fb799-35e), set by
-- the site's own code at the moment each event is written — never taken from
-- the request. Nullable, so existing rows stay exactly as they are.
ALTER TABLE shipsite_events ADD COLUMN shipsite_project_id TEXT;
