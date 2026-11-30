CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  display_name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS movies (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'watching',
  episode INTEGER NOT NULL DEFAULT 0,
  profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE
);

-- Existing database had camelCase columns? Rename only when needed.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='displayName')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='display_name') THEN
    ALTER TABLE profiles RENAME COLUMN "displayName" TO display_name;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='movies' AND column_name='profileId')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='movies' AND column_name='profile_id') THEN
    ALTER TABLE movies RENAME COLUMN "profileId" TO profile_id;
  END IF;
END $$;

ALTER TABLE movies ADD COLUMN IF NOT EXISTS episode INTEGER NOT NULL DEFAULT 0;
ALTER TABLE movies ADD COLUMN IF NOT EXISTS profile_id INTEGER;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movies_profile_id_fkey') THEN
    ALTER TABLE movies ADD CONSTRAINT movies_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

INSERT INTO profiles (display_name)
SELECT seed.name FROM (VALUES ('Me'), ('Sister'), ('Dad')) AS seed(name)
WHERE NOT EXISTS (SELECT 1 FROM profiles);
