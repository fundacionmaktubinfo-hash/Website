CREATE TABLE usuarios (
  id TEXT PRIMARY KEY,
  correo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('admin', 'staff', 'donador')),
  activo INTEGER NOT NULL DEFAULT 1,
  sal TEXT,
  clave TEXT,
  acepto_datos INTEGER,
  creado INTEGER NOT NULL
);

CREATE TABLE sesiones (
  token TEXT PRIMARY KEY,
  usuario TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  vence INTEGER NOT NULL
);
CREATE INDEX sesiones_usuario ON sesiones(usuario);

-- Enlaces de un solo uso para crear o cambiar la contraseña
CREATE TABLE enlaces (
  token TEXT PRIMARY KEY,
  usuario TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  vence INTEGER NOT NULL
);
CREATE INDEX enlaces_usuario ON enlaces(usuario);

CREATE TABLE intentos (origen TEXT NOT NULL, momento INTEGER NOT NULL);
CREATE INDEX intentos_origen ON intentos(origen, momento);

CREATE TABLE textos (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);

CREATE TABLE fotos (
  clave TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  alt TEXT NOT NULL,
  ancho INTEGER NOT NULL,
  alto INTEGER NOT NULL,
  datos TEXT NOT NULL
);

-- Quién cambió qué
CREATE TABLE historial (momento INTEGER NOT NULL, usuario TEXT NOT NULL, accion TEXT NOT NULL);
