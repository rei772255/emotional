CREATE TABLE drops (
	id TEXT PRIMARY KEY,
	lat REAL NOT NULL,
	lng REAL NOT NULL,
	message TEXT NOT NULL,
	style TEXT NOT NULL,
	visibility TEXT NOT NULL CHECK (visibility IN ('public', 'friends')),
	friend_hash TEXT,
	owner_hash TEXT NOT NULL,
	image BLOB NOT NULL,
	created_at INTEGER NOT NULL
);
CREATE INDEX drops_location ON drops (lat, lng);
