# Cien mil bolitas

Una página hecha entera con cien mil bolitas. Con el scroll se juntan en palabras, en un mar, en un mamut, en un cuadro de Vermeer, en un astronauta y en una galaxia. Una de ellas es tuya: le eliges el color y en cada escena le toca un papel distinto. Al final las acomodas tú, con una palabra, una foto, la cámara, un dibujo o un objeto 3D.

**[kelvinhe04.github.io/cien-mil-bolitas](https://kelvinhe04.github.io/cien-mil-bolitas/)**

![La palabra «bolitas» hecha con miles de bolitas; la primera o es una sola bolita naranja](public/img/compartir.jpg)

La idea de partida es [uixmat.dev](https://uixmat.dev/).

## Cómo está hecha

- **Bolitas**: `src/enjambre.ts`. La posición y la velocidad de cada una viven en dos texturas y las mueve la GPU: un resorte la lleva a su sitio, una corriente la arrastra en los cambios, y el puntero y tu bolita la apartan.
- **Formas**: `src/formas/`. Palabras con volumen (`mascara.ts`), fotos (`imagen.ts`), modelos 3D (`modelo.ts`), y el mar y la galaxia (`lugares.ts`). Todas reparten las bolitas en el mismo orden, de izquierda a derecha y de arriba abajo, para que una forma se convierta en otra sin cruzarse.
- **Historia**: `src/historia.ts`. Cada escena dice qué forma se arma, dónde va tu bolita y qué fondo lleva. Para añadir una, basta con agregar una entrada y su `<section>` en `index.html`.
- **Estudio**: `src/estudio.ts`. Acepta imágenes y modelos GLB, OBJ, STL y PLY. Guarda en imagen o en video, y el enlace para compartir lleva la creación dentro de la propia dirección (`src/enlace.ts`).
- **Fotos**: no salen del navegador. «Darle volumen real» calcula la profundidad ahí mismo con [Depth Anything V2](https://huggingface.co/onnx-community/depth-anything-v2-small) y [Transformers.js](https://github.com/huggingface/transformers.js); se descarga solo al usarlo.
- **Sonido**: `src/sonido.ts` lo genera al momento. Empieza apagado.

## Comandos

```sh
npm install
npm run dev
npm run build
npm run probar
```

`npm run probar` abre el estudio en headless, con `npm run dev` corriendo en el puerto 5210, y prueba palabras, fotos, dibujos, objetos, enlaces, descargas y móvil. `npm run deploy` compila la página y la publica en GitHub Pages (rama `gh-pages`).

## De dónde sale cada modelo

| | Fuente | Licencia |
|---|---|---|
| Mamut lanudo | [Smithsonian](https://3d.si.edu/) | CC0 |
| Astronauta | [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) | Libre |
| Busto, caballo, gato, ballena | [Poly Haven](https://polyhaven.com/models): `marble_bust_01`, `horse_statue_01`, `concrete_cat_statue`, `bronze_whale_statue` | CC0 |
| *La joven de la perla*, Johannes Vermeer | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:1665_Girl_with_a_Pearl_Earring.jpg) | Dominio público |

`tools/modelos.mjs` los endereza, los aligera y les calcula la sombra; los originales van en `modelos/`, que no se publica.
