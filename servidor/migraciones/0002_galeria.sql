CREATE TABLE proyectos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  descripcion TEXT NOT NULL DEFAULT '',
  creado INTEGER NOT NULL
);

-- "ruta" es para las fotos que ya venían con la página; las que sube el equipo van en "mini" y "datos" (JPEG en base64).
CREATE TABLE galeria (
  id TEXT PRIMARY KEY,
  proyecto TEXT REFERENCES proyectos(id) ON DELETE SET NULL,
  alt TEXT NOT NULL,
  pie TEXT NOT NULL DEFAULT '',
  ancho INTEGER NOT NULL,
  alto INTEGER NOT NULL,
  creado INTEGER NOT NULL,
  ruta TEXT,
  mini TEXT,
  datos TEXT
);
CREATE INDEX galeria_creado ON galeria(creado);
CREATE INDEX galeria_proyecto ON galeria(proyecto);

INSERT INTO proyectos (id, nombre, descripcion, creado) VALUES
  ('kakuma', 'Kakuma, Kenia', 'Encuentros, paisajes y tejidos del lugar donde nace nuestro primer proyecto.', 1);
INSERT INTO galeria (id, proyecto, alt, pie, ancho, alto, creado, ruta) VALUES
  ('grupo', 'kakuma', 'Maria Camila y siete personas, hombres y mujeres, de pie frente a un edificio amarillo con puerta azul. El aviso que hay entre ellas está cubierto.', 'Maria Camila con un grupo en Kakuma', 1280, 720, 4, 'assets/fotos/grupo.jpg'),
  ('dromedario', 'kakuma', 'Un dromedario al borde de una carretera, frente a tierra arenosa, acacias y cerros.', 'Un dromedario junto a la carretera', 739, 1050, 3, 'assets/fotos/dromedario.jpg'),
  ('cerro', 'kakuma', 'Cerro de piedra oscura sobre una llanura de tierra ocre, con arbustos verdes y un cielo azul con nubes.', 'La llanura y el cerro', 1600, 900, 2, 'assets/fotos/cerro.jpg'),
  ('manillas', 'kakuma', 'Un brazo con dos manillas tejidas en cuentas: una celeste con rojo y amarillo, y otra con los colores de la bandera de Kenia.', 'Manillas tejidas en cuentas', 900, 700, 1, 'assets/fotos/manillas.jpg');
