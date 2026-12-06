-- Calendario de publicaciones de redes de todos los locales (avisos por Telegram a la oficina)
CREATE TABLE IF NOT EXISTS publicaciones (
  id       INTEGER PRIMARY KEY,
  clave    TEXT UNIQUE,                -- cuando|local|titulo (para actualizar sin duplicar)
  cuando   TEXT NOT NULL,              -- 'YYYY-MM-DD HH:MM' hora de Madrid
  local    TEXT NOT NULL DEFAULT 'Hokusai', -- Hokusai | M7 Tarragona | M7 Salou | Hanaki Salou | Hanaki Barcelona
  red      TEXT NOT NULL DEFAULT 'Instagram',
  tipo     TEXT NOT NULL DEFAULT 'Post',
  titulo   TEXT NOT NULL,
  archivo  TEXT,
  pie      TEXT,
  nota     TEXT,
  estado   TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | subida | cancelada
  avisado  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS publicaciones_cuando ON publicaciones (cuando);
CREATE TABLE IF NOT EXISTS recordatorios_log (clave TEXT PRIMARY KEY, creado TEXT DEFAULT CURRENT_TIMESTAMP);
