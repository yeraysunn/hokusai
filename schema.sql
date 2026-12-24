-- HOKUSAI · base de datos D1 (reservas + fidelidad)
-- Crear:  npx wrangler d1 execute hokusai --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS reservas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,          -- enlace privado del cliente
  fecha       TEXT NOT NULL,                 -- YYYY-MM-DD
  hora        TEXT NOT NULL,                 -- HH:MM
  adultos     INTEGER NOT NULL DEFAULT 0,
  ninos       INTEGER NOT NULL DEFAULT 0,
  bebes       INTEGER NOT NULL DEFAULT 0,
  nombre      TEXT NOT NULL,
  telefono    TEXT NOT NULL,
  email       TEXT,
  comentarios TEXT,
  cumple      INTEGER NOT NULL DEFAULT 0,
  trona       INTEGER NOT NULL DEFAULT 0,
  carrito     INTEGER NOT NULL DEFAULT 0,
  estado      TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | confirmada | rechazada | cancelada
  tg_chat     TEXT,
  tg_msg      INTEGER,
  creada      TEXT NOT NULL DEFAULT (datetime('now')),
  gestionada_por TEXT
);
CREATE INDEX IF NOT EXISTS idx_reservas_fecha ON reservas (fecha, hora);

CREATE TABLE IF NOT EXISTS clientes (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo    TEXT NOT NULL UNIQUE,            -- va en el QR (HK-XXXXXX)
  token     TEXT NOT NULL UNIQUE,            -- enlace privado de la tarjeta
  nombre    TEXT NOT NULL,
  telefono  TEXT NOT NULL UNIQUE,            -- solo dígitos
  email     TEXT NOT NULL,
  promos    INTEGER NOT NULL DEFAULT 0,
  puntos    INTEGER NOT NULL DEFAULT 0,      -- saldo actual
  total     INTEGER NOT NULL DEFAULT 0,      -- puntos ganados en total (rango)
  creada    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS movimientos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  puntos     INTEGER NOT NULL,               -- + suma, - canje
  importe    REAL,                           -- € de la cuenta (sumas)
  concepto   TEXT NOT NULL,
  staff      TEXT,
  creado     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mov_cliente ON movimientos (cliente_id, creado);

-- Qué tarjeta tiene "abierta" cada miembro del personal en el bot
CREATE TABLE IF NOT EXISTS bot_estado (
  chat_id  TEXT PRIMARY KEY,
  codigo   TEXT,
  modo     TEXT,
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── Panel de admin ─────────────────────────────────────────
-- Horas cerradas a reservas (un registro por fecha+hora)
CREATE TABLE IF NOT EXISTS cierres (
  fecha TEXT NOT NULL,
  hora  TEXT NOT NULL,
  PRIMARY KEY (fecha, hora)
);
-- Estadísticas sin cookies: visitante = hash diario anónimo
CREATE TABLE IF NOT EXISTS visitas (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  dia      TEXT NOT NULL,
  visitante TEXT NOT NULL,
  pagina   TEXT NOT NULL,
  origen   TEXT NOT NULL,
  evento   TEXT,                 -- NULL = página vista; si no: llamar, whatsapp, como_llegar, reservar, instagram, tarjeta…
  creado   TEXT NOT NULL DEFAULT (datetime('now')),   -- UTC
  dispositivo TEXT,              -- movil | tablet | ordenador
  pais     TEXT
);
CREATE INDEX IF NOT EXISTS idx_visitas_dia ON visitas (dia);
-- Cambios de la carta hechos desde el panel (clave: p:<categoría>:<nº o nombre> · b:<grupo>:<nombre>)
CREATE TABLE IF NOT EXISTS carta_cambios (
  clave       TEXT PRIMARY KEY,
  oculto      INTEGER NOT NULL DEFAULT 0,
  agotado_dia TEXT,                 -- fecha en la que se marcó «agotado hoy» (caduca sola al día siguiente)
  nombre      TEXT,
  descripcion TEXT,
  precio      TEXT,
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── Pedidos online: para recoger y a domicilio ─────────────
CREATE TABLE IF NOT EXISTS pedidos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,   -- número de pedido (#12)
  token       TEXT NOT NULL UNIQUE,                -- enlace privado del cliente
  tipo        TEXT NOT NULL DEFAULT 'recoger',     -- recoger | domicilio
  fecha       TEXT NOT NULL,                       -- YYYY-MM-DD (hora de Madrid)
  hora        TEXT,                                -- HH:MM que pidió el cliente · NULL = lo antes posible
  hora_lista  TEXT,                                -- HH:MM que da el restaurante al aceptar
  nombre      TEXT NOT NULL,
  telefono    TEXT NOT NULL,
  email       TEXT,
  direccion   TEXT,                                -- solo a domicilio
  notas_dir   TEXT,                                -- piso, puerta, urbanización…
  lat         REAL,
  lng         REAL,
  comentarios TEXT,
  pago        TEXT NOT NULL DEFAULT 'efectivo',    -- efectivo | tarjeta (siempre al recibir)
  cambio      INTEGER,                             -- céntimos con los que paga (para llevar cambio)
  items       TEXT NOT NULL,                       -- JSON [{id,num,nombre,precio,uds}] · precio en céntimos
  subtotal    INTEGER NOT NULL,                    -- céntimos
  descuento   INTEGER NOT NULL DEFAULT 0,          -- céntimos (descuento por recoger en el local)
  envio       INTEGER NOT NULL DEFAULT 0,          -- céntimos
  total       INTEGER NOT NULL,                    -- céntimos
  estado      TEXT NOT NULL DEFAULT 'pendiente',   -- pendiente | aceptado | listo | entregado | rechazado | cancelado
  tg_chat     TEXT,
  tg_msg      INTEGER,
  impreso     TEXT,                                -- cuándo salió el ticket · NULL = en la cola de la impresora
  creado      TEXT NOT NULL DEFAULT (datetime('now')),
  gestionado_por TEXT
);
CREATE INDEX IF NOT EXISTS idx_pedidos_fecha ON pedidos (fecha, id);
CREATE INDEX IF NOT EXISTS idx_pedidos_cola ON pedidos (impreso, fecha);

-- Interruptores sueltos (pedidos_pausa = día en que se pausaron · impresora_visto = última conexión del TPV)
CREATE TABLE IF NOT EXISTS ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT
);
