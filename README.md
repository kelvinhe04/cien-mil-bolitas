# Cien mil bolitas

Cien mil bolitas que se juntan en héroes, personajes de anime, dragones, monumentos, paisajes, escenas y figuras abstractas. Al bajar por la página se pasa de una figura a otra; al final las acomodas tú, con una de las 83 figuras, una palabra, una foto, la cámara, un dibujo o un modelo 3D.

**[kelvinhe04.github.io/cien-mil-bolitas](https://kelvinhe04.github.io/cien-mil-bolitas/)**

![Ocho figuras hechas de bolitas: un soldado, una chica mágica, un dragón, un tigre, un moái, un nudo, un robot y un astronauta](public/img/compartir.jpg)

La idea de partida es [uixmat.dev](https://uixmat.dev/).

## Cómo está hecha

- **Bolitas**: `src/enjambre.ts`. La posición y la velocidad de cada una viven en dos texturas y las mueve la GPU: un resorte la lleva a su sitio, una corriente la arrastra en los cambios y el puntero la aparta. Las figuras animadas llevan sus huesos en otra textura, y cada bolita sigue a los dos que le tocan.
- **Figuras**: `src/figuras.ts` es la lista, con su nombre, su fondo y cómo se coloca. Casi todas vienen de un modelo 3D ya repartido en bolitas (`public/figuras/*.bin`, unos 450 KB cada una) y se piden según te acercas a ellas.
- **Abstractas**: `src/formas/abstractas.ts`. El nudo, el anillo, la esfera y el atractor salen de una fórmula que la GPU calcula en cada cuadro. El mar y la galaxia están en `src/formas/lugares.ts`.
- **Sin tirones**: abrir figuras, inflar palabras y tejer fotos se hace en un hilo aparte (`src/formas/taller.worker.ts`).
- **Recorrido**: `src/historia.ts` dice en qué orden salen. Las secciones, el menú de capítulos y los créditos se generan de esas mismas listas.
- **Estudio**: `src/estudio.ts`. Acepta imágenes y modelos GLB, OBJ, STL y PLY. Guarda en imagen o en video, y el enlace para compartir lleva la creación dentro de la propia dirección (`src/enlace.ts`).
- **Fotos**: no salen del navegador. «Darle volumen real» calcula la profundidad ahí mismo con [Depth Anything V2](https://huggingface.co/onnx-community/depth-anything-v2-small) y [Transformers.js](https://github.com/huggingface/transformers.js); se descarga solo al usarlo.

## Comandos

```sh
npm install
npm run dev
npm run build
npm run probar
```

`npm run probar` abre la página en headless, con `npm run dev` corriendo en el puerto 5210, y prueba el recorrido, la galería, palabras, fotos, dibujos, modelos, enlaces, descargas, móvil y conexiones lentas. Con un nombre al final prueba solo esa parte: `npm run probar -- galeria`. `npm run deploy` compila la página y la publica en GitHub Pages (rama `gh-pages`).

## Añadir una figura

1. Pon el modelo en `modelos/` (no se publica) y agrégalo a `tools/figuras/lista.js`. Ahí se puede recortar, girar y volver a pintar.
2. `npm run figuras -- su-id` lo reparte en cien mil bolitas.
3. Agrega una línea en `src/figuras.ts` y su autoría en `src/creditos.ts`.
4. `npm run miniaturas -- su-id` le saca la miniatura de la galería.

## De quién es cada modelo

Todos se convirtieron en bolitas. Algunos, además, se recortaron o se volvieron a pintar. El Fuji y el Gran Cañón están hechos con su relieve real, pero con la altura exagerada para que se reconozcan.

| Modelo | Autor | Licencia |
|---|---|---|
| [( FREE ) Burj Khalifa Dubai](https://sketchfab.com/3d-models/c1d6f5884c9c4a56b8d8f9c5555f1902) | SDC Performance | CC BY 4.0 |
| [Animated Dragon Three Motion Loops](https://sketchfab.com/3d-models/eca98cf6cd084c1596cecf716e110c29) | LasquetiSpice | CC BY 4.0 |
| [Anime Sword Boy](https://sketchfab.com/3d-models/9e1bdb4f137d44228e6b8876af8bcfc6) | CalvinQuan | CC BY 4.0 |
| [Arc de Triomphe, Paris (with texture)](https://sketchfab.com/3d-models/f5096afb1a3345e2bf1a82231d9f89c4) | HoangHiepVu | CC BY 4.0 |
| [Astronaut](https://github.com/nasa/NASA-3D-Resources) | NASA | Uso libre |
| [Baby Octopus](https://sketchfab.com/3d-models/8f53709f9f41453ba11961174bcc7569) | nataliedesign | CC BY 4.0 |
| [Blue Whale - Textured](https://sketchfab.com/3d-models/d24d19021c724c3a9134eebcb76b0e0f) | Bohdan Lvov | CC BY 4.0 |
| [Brandenburg Gate, Germany](https://sketchfab.com/3d-models/1df210f3fec941768ceb50c375856c10) | Fovea | CC BY 4.0 |
| [Christ the Redeemer](https://sketchfab.com/3d-models/d143e5357efd42529777438d0f72c79c) | JuanG3D | CC BY 4.0 |
| [Christmas Carousel](https://sketchfab.com/3d-models/fa6e353954f8424f9f466571d8ae949e) | SkyeSladeUT | CC BY 4.0 |
| [Clock Tower (Big Ben)](https://sketchfab.com/3d-models/9a1c691fac774bcca4e2ba565c4c9d9b) | ManySince910 | CC BY 4.0 |
| [Colosseum](https://sketchfab.com/3d-models/e749705838044be78ced42205f9f9dda) | Carlos.Maciel | CC BY 4.0 |
| [concrete_cat_statue](https://polyhaven.com/a/concrete_cat_statue) | Poly Haven | CC0 |
| [Cyber Samurai](https://sketchfab.com/3d-models/26ccafaddb2745ceb56ae5cfc65bfed5) | KhoaMinh | CC BY 4.0 |
| [Dragon (decimated sculpt)](https://sketchfab.com/3d-models/8d6c9e00b6234ae48a9ba8373d1a8b8f) | Ashraf Bouhadida | CC BY 4.0 |
| [Earth](https://sketchfab.com/3d-models/8a3f6e66955e41d48762d75725d3ab52) | Alan Zimmerman | CC BY 4.0 |
| [Eiffel Tower](https://sketchfab.com/3d-models/6830e60d2c1048f2a33e92679664f652) | Johnson Martin | CC BY 4.0 |
| [Elephant Animation Idle](https://sketchfab.com/3d-models/a8e7e10f005f4baab0a2f5079d759fcd) | GremorySaiyan | CC BY 4.0 |
| [Ferris wheel](https://sketchfab.com/3d-models/675ab80b477b40f280b7311f81fee730) | PureUgliness | CC BY 4.0 |
| [Ficus Bonsai](https://sketchfab.com/3d-models/f420ea9edb914e1b9b7adebbacecc7d8) | Scar56 | CC BY 4.0 |
| [Floating Castle](https://sketchfab.com/3d-models/1e157bab3a4042eb834ca07d73aa28ce) | Shahriar Shahrabi | CC BY 4.0 |
| [Floating Island of the Potion Brewer](https://sketchfab.com/3d-models/555992efd5c74cf299f5a3ab4acd0a3b) | vilmariina | CC BY 4.0 |
| [Floating Lighthouse](https://sketchfab.com/3d-models/323851f10fd7483aa803594767ba693a) | Kathrin&Christian | CC BY 4.0 |
| [Gislinge Viking Boat](https://sketchfab.com/3d-models/01098ad7973647a9b558f41d2ebc5193) | Opus Poly | CC BY 4.0 |
| [Golden Gate Bridge](https://sketchfab.com/3d-models/a0ee5a9c285849c0819af5f366be3835) | JuanG3D | CC BY 4.0 |
| [Great Wall survey](https://sketchfab.com/3d-models/eb94be2c56a14f009e6f0f2533c996d7) | DroneScan China | CC BY 4.0 |
| [Halloween little witch](https://sketchfab.com/3d-models/ccc023590bfb4789af9322864e42d1ab) | goblin165cm | CC BY 4.0 |
| [horse_statue_01](https://polyhaven.com/a/horse_statue_01) | Poly Haven | CC0 |
| [Japanese Temple](https://sketchfab.com/3d-models/a210febbec4f454dbd0df1d142be06bc) | Jainesh Pathak | CC BY 4.0 |
| [Japanese Torii gate Game Asset](https://sketchfab.com/3d-models/e12d2fa1b2b94928b8b87cb7787e2462) | Bazylonator | CC BY 4.0 |
| [Kiiro - original character](https://sketchfab.com/3d-models/3fe90872b5114f81aabd57f5a3f373b8) | Castherwil | CC BY 4.0 |
| [Kokura Castle](https://sketchfab.com/3d-models/aba23531911c45439067a6e0aaccad07) | AVATTA | CC BY 4.0 |
| [La joven de la perla](https://commons.wikimedia.org/wiki/File:1665_Girl_with_a_Pearl_Earring.jpg) | Johannes Vermeer | Dominio público |
| [Leaning tower of Pisa](https://sketchfab.com/3d-models/f0456bc36bdc4bfd8890f0dfdaf86656) | Aglaiapoulida | CC BY 4.0 |
| [Lion Crushing a Serpent](https://sketchfab.com/3d-models/d5e6b6a11da646f68a5fcba661dcae99) | Rigsters | CC BY 4.0 |
| [Magical Girl Merku-chan / マジカルメルクちゃん](https://sketchfab.com/3d-models/281842cf6c7340ddacf57dd396292197) | Kawatan | CC BY 4.0 |
| [Magical Girl Milch-chan / マジカルミルヒちゃん](https://sketchfab.com/3d-models/db55130451d747608448423646d015cf) | Kawatan | CC BY 4.0 |
| [marble_bust_01](https://polyhaven.com/a/marble_bust_01) | Poly Haven | CC0 |
| [Martial Artist](https://sketchfab.com/3d-models/249523d834814cb1bf379b827da60bfc) | Isiac DaGraca | CC BY 4.0 |
| [Moai head](https://sketchfab.com/3d-models/51da6f0f88d2497cbaf9ab8a3858692f) | xiaofeihui | CC BY 4.0 |
| [Model 9A - Blacktip Shark](https://sketchfab.com/3d-models/3bdfcf9c47134d4b9dc9888963622be9) | DigitalLife3D | CC BY 4.0 |
| [New York Lower Manhattan (cmp)](https://sketchfab.com/3d-models/229960a78e18465c875d9c23f3f94ad9) | ztrztr | CC BY 4.0 |
| [Night Dress](https://sketchfab.com/3d-models/cadc1e7d00f54cbeb14e0beb3b1a2e7f) | k asahi | CC BY 4.0 |
| [Norse Valkyrie](https://sketchfab.com/3d-models/a4b4ab11feb24b979fcd81013096fe63) | eon | CC BY 4.0 |
| [Parthenon - Acropolis, Athens Greece](https://sketchfab.com/3d-models/d5cc54ccd57a4bdeb3c164a96c677b59) | Nick G. Gizelis | CC BY 4.0 |
| [phoenix bird](https://sketchfab.com/3d-models/844ba0cf144a413ea92c779f18912042) | NORBERTO-3D | CC BY 4.0 |
| [Pirate Ship](https://sketchfab.com/3d-models/fe0ea2cee119476fb1a7524d5ff380dc) | Oleg Muzyka | CC BY 4.0 |
| [Pyramid](https://sketchfab.com/3d-models/67557ba5217d438da428fda334411fa6) | Mirfen | CC BY 4.0 |
| [Rigged for UE4 - Spartan - free](https://sketchfab.com/3d-models/666f485199db43488b14035f2a3840bf) | Andy Woodhead | CC BY 4.0 |
| [Robot Steampunk 3D-Coat 4.5 PBR](https://sketchfab.com/3d-models/91eb0eb061024bf1bc5e3eb5ffe385d8) | 3d-coat | CC BY 4.0 |
| [Samurai](https://sketchfab.com/3d-models/0ac619b7b276445cb69c1887dd21ede9) | MR.Sirapop | CC BY 4.0 |
| [Samurai Mayumi](https://sketchfab.com/3d-models/1ef5be384abc48f299f4e87d92af46b6) | SurplusBun | CC BY 4.0 |
| [Sci-Fi Soldier](https://sketchfab.com/3d-models/ffdbdf227ae344afa6bcf2788e3a0e13) | Lazanja | CC BY 4.0 |
| [Sketchfab 3D Editor Challenge: Littlest Tokyo](https://sketchfab.com/3d-models/d5ca33dacf10459a92a8de25fb362a23) | Sketchfab | CC BY 4.0 |
| [Soviet Super Hero](https://sketchfab.com/3d-models/b494f1507ee04efaaedd7795c5ab7513) | Pebegou | CC BY 4.0 |
| [Space Shuttle Atlantis](https://sketchfab.com/3d-models/2f04130e3c78439d9765b5ac71b333d2) | paburoviii | CC BY 4.0 |
| [Spasskaya tower of Moscow Kremlin, Russia](https://sketchfab.com/3d-models/0f1aaa45f39b4156ad28b6b83580251a) | Mikhail Volkov | CC BY 4.0 |
| [Starry Night Diorama Tilt Brush](https://sketchfab.com/3d-models/3e0b5185d1f8435b993e1bad2f82928e) | george peaslee | CC BY 4.0 |
| [Statue Of Liberty](https://sketchfab.com/3d-models/84094e8d5e724b5c882cf576ca12e44e) | Gravity Jack | CC BY 4.0 |
| [Stonehenge](https://sketchfab.com/3d-models/37cfc2bb99944703b5d57ea281030ca6) | ruslans3d | CC BY 4.0 |
| [Sydney Opera House](https://sketchfab.com/3d-models/317b2d540f0a4f7e8d87dd3b0372712d) | Nick Reinhardt | CC BY 4.0 |
| [Taj Mahal](https://sketchfab.com/3d-models/1c7e6ccc93d74681ae74c3d71c252789) | Meshick | CC BY 4.0 |
| [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) | Tilezen y sus fuentes | Datos abiertos |
| [The Great Pyramid of Giza](https://sketchfab.com/3d-models/4a251113722f4d969b6cf2ca5f35c502) | ianicolo | CC BY 4.0 |
| [The Great Wave Off Kanagawa](https://sketchfab.com/3d-models/e8db4a321c7240b999ccc5f1c002b30a) | tomonori | CC BY 4.0 |
| [Thor and the Midgard Serpent](https://sketchfab.com/3d-models/2ef4c45caa35450db1b876a7f94ff79d) | Mr. The Rich | CC BY 4.0 |
| [Tiger](https://sketchfab.com/3d-models/51ed5186afb04487ae6adb51f8ffd09b) | Nyilonelycompany | CC BY 4.0 |
| [Tree Sakura](https://sketchfab.com/3d-models/4a201fe7f1a548fa9a0b32388be75499) | RosticOstafi | CC BY 4.0 |
| [Tropical Island](https://sketchfab.com/3d-models/f91862f8c38b481aa19edccac851eefb) | Elin | CC BY 4.0 |
| [Tyrannosaurus Rex / Triceratops \[SmithsonianDPO\]](https://sketchfab.com/3d-models/e9fa58a7f25645db99b9519073c88b40) | Thomas Flynn | CC0 |
| [Tyrannosaurus Rex skeleton](https://sketchfab.com/3d-models/77e21c4e5d65468bbe11780ae0557b95) | Rigsters | CC BY 4.0 |
| [Windmill in Halikko, Kreivinmäki, Finland](https://sketchfab.com/3d-models/2a43c8bd492d4d11ad73e1d3f7ccb58a) | Lassi Kaukonen | CC BY 4.0 |
| [Woolly Mammoth](https://3d.si.edu/) | Smithsonian Institution | CC0 |
| [Yellow Heavy Robot 8K \[Download\]](https://sketchfab.com/3d-models/8fe08c70a9e1479e8d35d47e68b15afc) | Martark | CC BY 4.0 |

Las licencias CC BY 4.0 están en [creativecommons.org](https://creativecommons.org/licenses/by/4.0/deed.es). Los relieves usan [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/); sus fuentes están en la [lista de atribuciones de Tilezen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
