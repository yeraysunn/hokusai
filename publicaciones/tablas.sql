-- Calendario de publicaciones de redes (avisos por Telegram a la oficina)
CREATE TABLE IF NOT EXISTS publicaciones (
  id       INTEGER PRIMARY KEY,
  cuando   TEXT NOT NULL,              -- 'YYYY-MM-DD HH:MM' hora de Madrid
  red      TEXT NOT NULL DEFAULT 'Instagram',
  tipo     TEXT NOT NULL DEFAULT 'post', -- post | story | reel | carrusel | tiktok
  titulo   TEXT NOT NULL,
  archivo  TEXT,                       -- ruta dentro de web-hokusai
  pie      TEXT,                       -- texto para copiar
  nota     TEXT,
  estado   TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | subida | cancelada
  avisado  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS publicaciones_cuando ON publicaciones (cuando);
CREATE TABLE IF NOT EXISTS recordatorios_log (clave TEXT PRIMARY KEY, creado TEXT DEFAULT CURRENT_TIMESTAMP);
