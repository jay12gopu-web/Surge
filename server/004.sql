-- Retire only the original, private sample rooms. Keep shared and customised rooms intact.
UPDATE spaces
SET kind = 'archived', details = json_set(details, '$.kind', 'archived')
WHERE kind = 'live'
  AND (json_extract(details, '$.starter'), json_extract(details, '$.name')) IN (
    ('moon', 'After Hours'), ('orbit', 'Orbit')
  )
  AND json_extract(details, '$.public') = 0
  AND json_array_length(details, '$.members') = 1
  AND json_array_length(details, '$.invites') = 0
  AND json_extract(details, '$.channels') IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM messages
    WHERE channel GLOB 'server:' || spaces.id || ':*'
  );
PRAGMA user_version=4;
