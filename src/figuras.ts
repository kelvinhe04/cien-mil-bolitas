// Las figuras: cómo se llaman, qué se cuenta de ellas, de qué lado se ven mejor y sobre qué fondo.
// Las bolitas de cada una están en public/figuras; se hornean con tools/figuras.mjs.
import type { Formula } from './formas/taller.worker';

export type Fondo = [string, string]; // el centro y las orillas
export type Capitulo = 'heroes' | 'anime' | 'leyendas' | 'animales' | 'paises' | 'paisajes' | 'abstracto' | 'escenas';

export const NOCHE: Fondo = ['#1c2c78', '#090f33'], AGUA: Fondo = ['#0d5560', '#031a22'], VINO: Fondo = ['#5a1226', '#1a040c'], ESPACIO: Fondo = ['#0c0d22', '#010104'];
const HIELO: Fondo = ['#dfe9ee', '#93acbc'], CIELO: Fondo = ['#c4e4fb', '#6fb0e4'], CHICLE: Fondo = ['#ffd9e4', '#ee9db8'], LILA: Fondo = ['#dcd4fa', '#a596de'], AMANECER: Fondo = ['#ffe3c2', '#f0a184'];
const CARBON: Fondo = ['#34353e', '#0b0b0f'], SELVA: Fondo = ['#17503a', '#04160f'], BRASA: Fondo = ['#7a2416', '#200607'], UVA: Fondo = ['#43237a', '#120627'], TIERRA: Fondo = ['#59382a', '#170b07'], ACERO: Fondo = ['#2d4a66', '#0a1420'];

export interface Figura {
  id: string;
  nombre: string;
  /** País, sitio o serie. */
  de?: string;
  dato?: string;
  cap: Capitulo;
  fondo: Fondo;
  /** Vuelta e inclinación con las que mejor se ve, en radianes. */
  giro: number;
  alza: number;
  /** Retoque de tamaño en el recorrido. */
  e: number;
  creditos: string[];
  /** Las que no vienen en un archivo: salen de una fórmula. */
  hace?: Formula; // la calcula el taller, no viene en un archivo
}
type Extra = Partial<Pick<Figura, 'de' | 'dato' | 'giro' | 'alza' | 'e' | 'hace'>>;
const lista: Figura[] = [];
const f = (cap: Capitulo, id: string, nombre: string, fondo: Fondo, creditos: string | string[], x: Extra = {}) => lista.push({ id, nombre, cap, fondo, giro: 0.45, alza: 0.1, e: 1, creditos: [creditos].flat().filter(Boolean), ...x });

f('heroes', 'ciudad', 'El héroe llega de noche', NOCHE, ['sovietico', 'manhattan'], { dato: 'Abajo está Manhattan. Cada ventana encendida es una bolita.', giro: 0.3, alza: 0.16 });
f('heroes', 'kiiro', 'Kiiro', CARBON, 'kiiro', { dato: 'Lucha con cristales de energía. Es un personaje original de Castherwil.', giro: 0.35 });
f('heroes', 'armadura', 'Soldado de otro siglo', ACERO, 'soldado', { dato: 'Armadura roja, casco cerrado y botas de metal.', giro: 0.35 });
f('heroes', 'mecha', 'Mecha', BRASA, 'amarillo', { dato: 'Dos piernas, dos cañones y un piloto adentro.', giro: 0.5 });
f('heroes', 'heroe', 'Superhéroe con capa', NOCHE, 'sovietico', { giro: 0.3 });
f('heroes', 'robot', 'Robot de vapor', AGUA, 'robot', { giro: 0.3 });

// Personajes conocidos, en modelos hechos por fans. `de` es la serie.
f('anime', 'nube', 'Goku en la nube Kinton', CIELO, 'nube', { de: 'Dragon Ball', dato: 'A la nube solo puede subirse quien tiene el corazón puro.', giro: 0.35, alza: 0.08, e: 0.95 });
f('anime', 'goku', 'Goku', CIELO, 'goku', { de: 'Dragon Ball', giro: 0.3 });
f('anime', 'gokuui', 'Goku, Ultra Instinto', UVA, 'gokuui', { de: 'Dragon Ball', giro: 0.3 });
f('anime', 'shenron', 'Shenron', NOCHE, ['shenron', 'esferas'], { de: 'Dragon Ball', giro: 0.35 });
f('anime', 'freezer', 'Freezer', ESPACIO, 'freezer', { de: 'Dragon Ball', giro: 0.35 });
f('anime', 'majinbuu', 'Majin Buu', AGUA, 'majinbuu', { de: 'Dragon Ball', giro: 0.25 });
f('anime', 'a18', 'Androide 18', AMANECER, 'a18', { de: 'Dragon Ball', giro: 0.3 });
f('anime', 'zoro', 'Roronoa Zoro', BRASA, 'zoro', { de: 'One Piece', dato: 'Pelea con tres espadas: una en cada mano y otra en la boca.', giro: 0.2, alza: 0.12 });
f('anime', 'luffy', 'Monkey D. Luffy', CIELO, 'luffy', { de: 'One Piece', giro: 0.3 });
f('anime', 'usopp', 'Usopp', AMANECER, 'usopp', { de: 'One Piece', giro: 0.3 });
f('anime', 'chopper', 'Tony Tony Chopper', CHICLE, 'chopper', { de: 'One Piece', giro: 0.35 });
f('anime', 'jinbe', 'Jinbe', HIELO, 'jinbe', { de: 'One Piece', giro: 0.3 });
f('anime', 'merry', 'Going Merry', AGUA, 'merry', { de: 'One Piece', giro: 0.8, alza: 0.14 });
f('anime', 'narutos', 'Naruto y sus clones', SELVA, 'narutos', { de: 'Naruto', dato: 'Dos de los tres son clones de sombra. No se sabe cuáles.', giro: 0.3, alza: 0.12 });
f('anime', 'itachi', 'Itachi Uchiha', HIELO, 'itachi', { de: 'Naruto', giro: 0.35 });
f('anime', 'madara', 'Madara Uchiha', AMANECER, 'madara', { de: 'Naruto', giro: 0.35 });
f('anime', 'hashirama', 'Las mil manos de Hashirama', SELVA, 'hashirama', { de: 'Naruto', giro: 0.35 });
f('anime', 'ramen', 'Ramen Ichiraku', NOCHE, 'ramen', { de: 'Naruto', giro: 0.5, alza: 0.2 });
f('anime', 'ichigo', 'Ichigo, Hollow completo', VINO, 'ichigo', { de: 'Bleach', dato: 'En esto se convierte cuando pierde el control contra Ulquiorra.', giro: 0.3 });
f('anime', 'kon', 'Kon', LILA, 'kon', { de: 'Bleach', giro: 0.3 });
f('anime', 'cincohojas', 'Las espadas de Asta', HIELO, ['trebol', 'espadas'], { de: 'Black Clover', dato: 'El trébol de cinco hojas marca su grimorio. De ahí saca espadas que anulan la magia.', giro: 0.25, alza: 0.04 });
f('anime', 'nero', 'Nero', CHICLE, 'nero', { de: 'Black Clover', giro: 0.35 });
f('anime', 'charmy', 'Charmy Pappitson', AMANECER, 'charmy', { de: 'Black Clover', giro: 0.1 });
f('anime', 'titan', 'El Titán Colosal', AMANECER, ['coloso', 'muro'], { de: 'Attack on Titan', dato: 'El muro mide 50 metros. Él, 60.', giro: 0.2, alza: 0.1 });
f('anime', 'mikasa', 'Mikasa Ackerman', CIELO, 'mikasa', { de: 'Attack on Titan', giro: 0.3 });
f('anime', 'igris', 'Igris', UVA, 'igris', { de: 'Solo Leveling', dato: 'Jinwoo tiene que vencerlo para cambiar de clase. Después pelea a su lado, como sombra.', giro: 0.35 });
f('anime', 'dagas', 'La Ira de Kamish', CARBON, 'dagas', { de: 'Solo Leveling', giro: 0.3 });
f('anime', 'rudeus', 'Rudeus Greyrat', CIELO, 'rudeus', { de: 'Mushoku Tensei', dato: 'Su bastón se llama Aqua Heartia. Se lo regalaron cuando cumplió diez años.', giro: 0.3, alza: 0.14 });
f('anime', 'roxy', 'Roxy Migurdia', LILA, 'roxy', { de: 'Mushoku Tensei', giro: 0.3 });
f('anime', 'rengoku', 'Kyojuro Rengoku', NOCHE, 'rengoku', { de: 'Demon Slayer', dato: 'Es el Pilar de la Llama. Por eso su capa termina en fuego.', giro: 0.35 });
f('anime', 'tanjiro', 'Tanjiro Kamado', HIELO, 'tanjiro', { de: 'Demon Slayer', giro: 0.35 });
f('anime', 'nezuko', 'Nezuko Kamado', SELVA, 'nezuko', { de: 'Demon Slayer', giro: -0.1 });
f('anime', 'inosuke', 'Inosuke Hashibira', AGUA, 'inosuke', { de: 'Demon Slayer', giro: 0.15 });
f('anime', 'saitama', 'Saitama', AGUA, 'saitama', { de: 'One Punch Man', dato: 'Gana todas las peleas de un golpe, y por eso se aburre.', giro: 0.35 });
f('anime', 'eva', 'EVA-01', BRASA, 'eva', { de: 'Neon Genesis Evangelion', dato: 'Parece un robot, pero debajo de la armadura hay un ser vivo.', giro: 0.35 });
f('anime', 'totoro', 'Totoro', SELVA, 'totoro', { de: 'Mi vecino Totoro', dato: 'La película es de 1988. Desde entonces es la imagen de Studio Ghibli.', giro: 0.3, alza: 0.14 });
f('anime', 'ryuk', 'Ryuk', HIELO, 'ryuk', { de: 'Death Note', giro: 0.35 });
f('anime', 'alphonse', 'Alphonse Elric', TIERRA, 'alphonse', { de: 'Fullmetal Alchemist', giro: 0.35 });
f('anime', 'guts', 'La armadura del Berserker', VINO, 'guts', { de: 'Berserk', giro: 1.7 });
f('anime', 'santuario', 'Santuario Malévolo', CARBON, 'santuario', { de: 'Jujutsu Kaisen', giro: 0.4, alza: 0.16 });
f('anime', 'denji', 'Denji y Pochita', AGUA, 'denji', { de: 'Chainsaw Man', giro: 0.3 });
f('anime', 'killua', 'Killua Zoldyck', NOCHE, 'killua', { de: 'Hunter × Hunter', giro: -0.5 });
f('anime', 'anya', 'Anya Forger', CIELO, 'anya', { de: 'Spy × Family', giro: 0.3 });
f('anime', 'megumin', 'Megumin', AMANECER, 'megumin', { de: 'KonoSuba', giro: 0.3 });
// Personajes originales.
f('anime', 'espadachin', 'El espadachín', LILA, 'espadachin', { dato: 'La espada mide casi lo que él.', giro: 0.2 });
f('anime', 'milch', 'Magical Milch', CHICLE, 'milch', { dato: 'Chica mágica original de Kawatan, con sus estrellas y sus alitas.', giro: 0.2 });
f('anime', 'mayumi', 'Mayumi', BRASA, 'mayumi', { dato: 'Samurái a media pelea, con el pelo al viento. La creó SurplusBun.', giro: 0.6 });
f('anime', 'patada', 'Artista marcial', SELVA, 'marcial', { dato: 'Tiene la pierna en alto y no piensa bajarla.', giro: -0.5 });
f('anime', 'merku', 'Magical Merku', CIELO, 'merku', { giro: 0.2 });
f('anime', 'vestido', 'Vestido de noche', LILA, 'vestido', { giro: 0.25 });
f('anime', 'brujita', 'Brujita de Halloween', UVA, 'brujita', { giro: 0.25 });

f('leyendas', 'dragonvuela', 'Un dragón que sí vuela', VINO, 'dragon', { dato: 'Mueve las alas y la cola. Las cien mil bolitas se acomodan a cada aleteo.', giro: -0.6, alza: 0.32, e: 1.2 });
f('leyendas', 'serpiente', 'Thor contra la serpiente', AGUA, 'serpiente', { de: 'Mitología nórdica', dato: 'Jörmungandr rodea el mundo entero. En el Ragnarök se matan el uno al otro.', giro: 0.1, alza: 0.14 });
f('leyendas', 'samurai', 'Samurái cibernético', HIELO, 'cibersamurai', { dato: 'Mitad máquina, pero con las katanas de siempre.', giro: 0.4 });
f('leyendas', 'fenix', 'El ave fénix', UVA, 'fenix', { dato: 'Se quema, queda en cenizas y vuelve a nacer.', giro: 0.7, alza: 0.15, e: 1.05 });
f('leyendas', 'dragon', 'Dragón rojo', AGUA, 'dragon3', { giro: 0.5 });
f('leyendas', 'valquiria', 'Valquiria', NOCHE, 'valquiria', { giro: 0.3 });
f('leyendas', 'samurairojo', 'Samurái', HIELO, 'samurai', { giro: 0.4 });
f('leyendas', 'espartano', 'Espartano', AGUA, 'espartano', { giro: 0.3 });

f('animales', 'tigre', 'Tigre', SELVA, 'tigre', { dato: 'No hay dos con las mismas rayas.', giro: 0.55 });
f('animales', 'dinosaurios', 'Tiranosaurio contra triceratops', HIELO, 'trextri', { dato: 'Son esqueletos escaneados por el Smithsonian. Ganó el de arriba.', giro: -0.85, alza: 0.08 });
f('animales', 'ballenaazul', 'Ballena azul', AGUA, 'ballenaazul', { dato: 'El animal más grande que ha existido. Su corazón pesa unos 180 kilos.', giro: 0.9, alza: 0.2 });
f('animales', 'elefante', 'Elefante', AMANECER, 'elefante', { giro: 0.5 });
f('animales', 'tiburon', 'Tiburón de puntas negras', AGUA, 'tiburon', { giro: 0.6 });
f('animales', 'pulpo', 'Pulpo bebé', AGUA, 'pulpo', { giro: 0.3 });
f('animales', 'leon', 'León y serpiente', CARBON, 'leon', { giro: 0.3 });
f('animales', 'mamut', 'Mamut lanudo', HIELO, 'mamut', { giro: -1.0 });
f('animales', 'trex', 'Tiranosaurio', TIERRA, 'trex', { giro: 1.0 });
f('animales', 'gato', 'Gato de piedra', SELVA, 'gato', { giro: 0.4 });
f('animales', 'caballo', 'Caballo encabritado', VINO, 'caballo', { giro: 0.4 });

f('paises', 'eiffel', 'Torre Eiffel', UVA, 'eiffel', { de: 'Francia', dato: 'Se hizo para la Exposición Universal de 1889 y tenía permiso por veinte años.', giro: 0.6, alza: 0.06 });
f('paises', 'taj', 'Taj Mahal', AMANECER, 'taj', { de: 'India', dato: 'Un emperador lo mandó construir para su esposa, Mumtaz Mahal.', giro: 0.5, alza: 0.2, e: 0.92 });
f('paises', 'libertad', 'Estatua de la Libertad', NOCHE, 'libertad', { de: 'Estados Unidos', dato: 'Es de cobre. Llegó en 1885 del color de una moneda y se fue poniendo verde.', giro: 0.4, alza: 0 });
f('paises', 'chichen', 'El Castillo de Chichén Itzá', SELVA, 'chichen2', { de: 'México', dato: 'Cuatro escaleras de 91 escalones y uno más arriba: 365, uno por día.', giro: 0.55, alza: 0.24 });
f('paises', 'moai', 'Moái de Rapa Nui', CIELO, 'moai', { de: 'Chile', dato: 'En la isla hay casi mil. A muchos la tierra les tapó el cuerpo.', giro: 0.3, e: 0.93 });
f('paises', 'opera', 'Ópera de Sídney', VINO, 'opera', { de: 'Australia', dato: 'Se terminó en 1973, diez años después de lo previsto.', giro: 0.5, alza: 0.18 });
f('paises', 'cristo', 'Cristo Redentor', SELVA, 'cristo', { de: 'Brasil', giro: 0.35 });
f('paises', 'coliseo', 'Coliseo', TIERRA, 'coliseo2', { de: 'Italia', alza: 0.42 });
f('paises', 'pisa', 'Torre de Pisa', SELVA, 'pisa', { de: 'Italia' });
f('paises', 'bigben', 'Big Ben', NOCHE, 'bigben', { de: 'Inglaterra', giro: 0.6 });
f('paises', 'stonehenge', 'Stonehenge', SELVA, 'stonehenge', { de: 'Inglaterra', alza: 0.3 });
f('paises', 'arco', 'Arco de Triunfo', NOCHE, 'arco', { de: 'Francia', giro: 0.4 });
f('paises', 'brandenburgo', 'Puerta de Brandeburgo', ACERO, 'brandenburgo', { de: 'Alemania', giro: 0.35, alza: 0.16 });
f('paises', 'acropolis', 'Acrópolis de Atenas', NOCHE, 'partenon', { de: 'Grecia', giro: 0.5, alza: 0.35 });
f('paises', 'molino', 'Molino de Halikko', NOCHE, 'molino', { de: 'Finlandia', giro: 0.3, alza: 0.14 });
f('paises', 'kremlin', 'Torre Spásskaya', HIELO, 'kremlin', { de: 'Rusia', giro: 0.4 });
f('paises', 'giza', 'Gran Pirámide de Guiza', NOCHE, 'giza', { de: 'Egipto', giro: 0.5, alza: 0.26 });
f('paises', 'burj', 'Burj Khalifa', UVA, 'burj', { de: 'Emiratos Árabes Unidos', alza: 0.04 });
f('paises', 'muralla', 'Muralla China', AMANECER, 'muralla', { de: 'China', giro: 0.4, alza: 0.4 });
f('paises', 'torii', 'Torii', HIELO, 'torii', { de: 'Japón', giro: 0.35 });
f('paises', 'pagoda', 'Pagoda', CIELO, 'pagoda2', { de: 'Japón', giro: 0.6 });
f('paises', 'kokura', 'Castillo de Kokura', NOCHE, 'kokura', { de: 'Japón', giro: 0.5, alza: 0.24 });
f('paises', 'goldengate', 'Golden Gate', HIELO, 'goldengate', { de: 'Estados Unidos', giro: 0.55, alza: 0.12 });

f('paisajes', 'japon', 'El Fuji detrás de una pagoda', CIELO, ['relieve', 'pagoda2', 'sakura'], { de: 'Japón', dato: 'La montaña sale del relieve real. El cerezo florece una o dos semanas al año.', giro: 0.06, alza: 0.1 });
f('paisajes', 'canon', 'El Gran Cañón', NOCHE, 'relieve', { de: 'Estados Unidos', dato: 'El río Colorado lleva cavándolo cinco o seis millones de años.', giro: -0.85, alza: 0.62 });
f('paisajes', 'everest', 'El Everest', ACERO, 'relieve', { de: 'Nepal y China', dato: 'Son 8849 metros. Aquí caben 26 kilómetros de cordillera, con sus alturas de verdad.', giro: 0.5, alza: 0.42 });
f('paisajes', 'tierra', 'Y todo eso cabe aquí', ESPACIO, 'tierra', { dato: 'Repartida en cien mil, a cada bolita le tocan 5100 kilómetros cuadrados.', giro: 0.5, alza: 0.25 });
f('paisajes', 'fuji', 'Monte Fuji', AMANECER, 'relieve', { de: 'Japón', alza: 0.24 });
f('paisajes', 'cervino', 'Cervino', NOCHE, 'relieve', { de: 'Suiza e Italia', alza: 0.4 });
f('paisajes', 'granola', 'La gran ola de Kanagawa', AGUA, 'granola', { de: 'Hokusai, hacia 1831', giro: 0, alza: 0 });
f('paisajes', 'nocheestrellada', 'La noche estrellada', NOCHE, 'nocheestrellada', { de: 'Van Gogh, 1889', giro: 0.1, alza: 0.05 });
f('paisajes', 'isla', 'Isla desierta', AGUA, 'isla', { alza: 0.35 });
f('paisajes', 'sakura', 'Cerezo llorón', NOCHE, 'sakura', {});
f('paisajes', 'bonsai', 'Bonsái de ficus', HIELO, 'bonsai', {});

f('abstracto', 'nudo', 'Un nudo que no se puede deshacer', NOCHE, '', { dato: 'Se llama trébol y es el más sencillo de los nudos de verdad: para soltarlo hay que cortarlo.', giro: 0, alza: 0, hace: 'nudo' });
f('abstracto', 'atractor', 'Orden dentro del caos', CARBON, '', { dato: 'Es el atractor de Aizawa. Todas siguen la misma ecuación y ninguna repite el camino.', giro: 0, alza: 0.2, hace: 'atractor' });
f('abstracto', 'anillo', 'Un anillo de humo', ESPACIO, '', { dato: 'Se da la vuelta a sí mismo sin parar, como los que hacen los delfines bajo el agua.', giro: 0, alza: 0.75, hace: 'anillo' });
f('abstracto', 'esfera', 'Una esfera que respira', UVA, '', { dato: 'Varias ondas la recorren a la vez y nunca coinciden dos veces igual.', giro: 0, alza: 0.1, hace: 'esfera' });
f('abstracto', 'helice', 'ADN', AGUA, '', { giro: 0, alza: 0, hace: 'helice' });

f('escenas', 'tokio', 'Una esquina de Tokio', LILA, 'tokio', { dato: 'Tienda abajo, casas arriba y un gato de la suerte vigilando desde el techo.', giro: 0.6, alza: 0.2 });
f('escenas', 'tortuga', 'Un castillo con patas', AMANECER, 'tortuga', { dato: 'Viaja sobre una tortuga que nada por el cielo, con las gaviotas detrás.', giro: 0.45, alza: 0.14 });
f('escenas', 'carrusel', 'El carrusel da vueltas', VINO, 'carrusel', { dato: 'Es de Navidad: en lugar de caballos lleva renos.', giro: 0.3, alza: 0.08, e: 0.93 });
f('escenas', 'astronauta', 'De visita en la Luna', ESPACIO, ['astronauta', 'tierra'], { dato: 'Desde ahí, la Tierra se ve casi cuatro veces más ancha que la Luna desde aquí.', giro: -0.12, alza: 0.08 });
f('escenas', 'galaxia', 'Nuestra galaxia', ESPACIO, '', { dato: 'Tiene unos cien mil millones de estrellas. Para darle una bolita a cada una harían falta un millón de páginas como esta.', giro: 0, alza: 0.82, hace: 'galaxia', e: 0.8 });
f('escenas', 'barco', 'Barco pirata', AGUA, 'pirata', { giro: 0.9 });
f('escenas', 'vikingo', 'Barca vikinga', HIELO, 'vikingo', { giro: 0.9 });
f('escenas', 'alquimista', 'La isla del alquimista', AGUA, 'islapocion', {});
f('escenas', 'faro', 'Faro flotante', UVA, 'faro', {});
f('escenas', 'rueda', 'Rueda de la fortuna', UVA, 'rueda', { giro: 0.5 });
f('escenas', 'transbordador', 'Transbordador Atlantis', ESPACIO, 'transbordador', { giro: 0.9, alza: 0.35 });
f('escenas', 'busto', 'Busto de mármol', VINO, 'busto', { giro: 0.3 });

export const FIGURAS = lista;
export const figura = (id: string) => lista.find((x) => x.id === id);
export const CAPITULOS: { id: Capitulo; nombre: string }[] = [
  { id: 'heroes', nombre: 'Héroes' }, { id: 'anime', nombre: 'Anime' }, { id: 'leyendas', nombre: 'Leyendas' }, { id: 'animales', nombre: 'Animales' },
  { id: 'paises', nombre: 'Países' }, { id: 'paisajes', nombre: 'Paisajes' }, { id: 'abstracto', nombre: 'Abstracto' }, { id: 'escenas', nombre: 'Escenas' },
];
