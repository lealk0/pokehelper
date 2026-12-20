# PokeHelper · Notas técnicas de la versión 0.30.0 (archivo)

Simulador web y Android para la pantalla secundaria de la AYN Thor. Abre directamente el combate. Pulsa una columna para consultar sus detalles o usa Cambiar para elegir un lado y buscar por número o nombre. Ajustes permite cambiar de idioma, desactivar el movimiento y restablecer el ejemplo.

En Combate se mide el área visible de cada tira de sprites en su orientación actual. Todos los fotogramas comparten el mismo encuadre y los sprites anchos mantienen sus proporciones. Los GIF conservan su lienzo completo. Las miniaturas y los detalles mantienen su tamaño original.

## Legendarios

El lector cubre 71 legendarios y 36 fichas alternativas de la Pokédex local. La [tabla de pruebas](../pruebas-legendarios.csv) distingue las poses del paquete de referencia de las fichas de combate. Cada fila se evaluó en una escena simulada por lado, a tamaño normal, reducido con menú y variocolor. Para Eternatus Eternamax solo se probó la imagen estática normal de Showdown. Estas pruebas comprueban el índice local y no miden la precisión en juegos distintos.

En simulaciones con fotogramas de los GIF del índice, Kyurem Negro acertó en 218 de 218 pruebas y Lugia en 141 de 150. Nueve fotogramas frontales de Lugia con las alas extendidas quedaron sin identificar. Estas cifras incluyen poses repetidas y no son mediciones en la consola.

Las dos fases de Xerneas comparten ficha. El reconocimiento de Silvally identifica la especie sin deducir el disco equipado. Las poses de Ogerpon se agrupan por máscara. Solo Mega Latias y Mega Latios requieren confirmación si son indistinguibles.

Para regenerar el índice usa también las imágenes de scripts/legendary-poses.json con los mismos prefijos que las megas y los GIF de Showdown de Lugia y Kyurem Negro en ambas vistas, en las carpetas animado correspondientes.

## Pokémon paradoja y Terapagos

Para la pose frontal de Bramaluna con las alas levantadas, el lector localiza las bandas doradas del pecho y verifica las posiciones relativas de los cuernos, hombros, plumas y alas en varias escalas. No necesita ver las puntas de las alas ni leer el nombre.

Las referencias incluyen variantes de paleta, espaldas alternativas y poses animadas disponibles. Si falla la identificación habitual, se compara el contraste local de dos zonas de 20 × 16 píxeles a distintas escalas. El caparazón de Terapagos Astral se comprueba solo en la vista trasera y el centro de Roaring Moon solo en la frontal. Cada comprobación funciona por separado, independientemente del otro Pokémon.

## Megaevoluciones y fusiones

El índice incluye referencias de frente y de espaldas para las 92 formas mega del catálogo. La IA contrasta también las marcas del ala y la cabeza de Mega Charizard X de espaldas y la pose activa de Kyurem Blanco de frente. Se incluyen ambas fusiones de Kyurem en los dos lados. Si coinciden las imágenes de los dos sexos de Mega Meowstic, se muestra «Mega» con sus estadísticas compartidas.

## Mega Latias y Mega Latios

En IA automática aparece una pregunta en la propia ficha solo si se confirman dos coincidencias fuertes y casi iguales entre Mega Latias y Mega Latios. Las formas normales y las lecturas de baja confianza no generan preguntas. Toca una opción y, para corregirla, abre la ficha y pulsa Cambiar elección. La respuesta es independiente para cada lado. Caduca al salir del combate o al cambiar el Pokémon detectado en ese lado. Si se sustituyen entre sí sin una transición detectable, usa Cambiar elección.

## Reconocimiento de patrones

La IA automática compara la posición de las marcas en ambos lados del combate. Calcula escala, desplazamiento y un cambio de color común antes de comprobar una muestra de puntos del sprite. Cuando dos especies son casi idénticas, puede quedar en espera. Las poses no cubiertas por el índice siguen usando el clasificador local. El modo Solo combate mantiene la forma confirmada del lado que sigue en pantalla aunque cambie el contrario.

Para regenerar native/models/patterns.gz se necesitan NumPy, Pillow y los sprites estáticos de referencia de Pokémon Showdown organizados por número, vista y nombre de archivo. Ejecuta `python scripts/patterns.py /ruta/a/PokeVision/datos /ruta/a/variantes /ruta/a/paradojas /ruta/a/megas`. Para STARMIE, GLIMMORA, SCOVILLAIN y las formas enumeradas en scripts/mega-forms.json utiliza los PNG del Generation 9 Pack de Front, Back, Front shiny y Back shiny con prefijos Front-, Back-, FrontS- y BackS- respectivamente. El archivo scripts/charizard-x-colors.json contiene promedios de color de una cuadrícula de 20 × 16 celdas de la pose trasera. En paradojas usa los PNG del Generation 9 Pack con el nombre de la especie en mayúsculas sin espacios seguido de -Back o -Front. Añade -v para la espalda alternativa y después -s para shiny. Ejemplos: ROARINGMOON-Back-v-s.png y TERAPAGOS_2-Back.png. Conserva los GIF disponibles en las carpetas animado de Showdown. Incluye el GIF de Showdown en `0706/espalda/animado/goodra-hisui.gif`. En variantes coloca GOODRA_1.png del Generation 9 Pack de Back shiny como Back-s-h.png y las dos versiones opcionales Vanilla Style de Back y Back shiny como Back-v-h.png y Back-v-s-h.png. El archivo scripts/pattern-forms.json vincula cada nombre alternativo con su ficha. El índice incluye puntos y medidas de 1.698 vistas traseras y 1.671 frontales. No guarda capturas del usuario.

## Arcanine

La IA contrasta la melena, las marcas y el contorno de Arcanine bajo un mismo cambio de brillo y color. El índice arcanine.txt contiene 14 referencias del modelo PokeVision1025 para Kanto e Hisui, incluidas variantes shiny y espaldas alternativas del Generation 9 Pack y Pokémon Showdown. Cada fila contiene vista (0 espalda, 1 frente), forma y 256 valores cuantizados. Si la forma queda sin confirmar, puedes elegirla en la ficha. Las poses recortadas y los efectos intensos todavía pueden impedir la identificación.

## Ahorro de batería

En **IA automática → Solo combate**, el lector compara una muestra de 32 × 24 puntos por lado con la última imagen analizada. Mientras el combate permanece estable, comprueba los cambios cada 260 ms y vuelve a identificar cada sprite aproximadamente cada segundo. Si ambas zonas están vacías y sin cambios, las revisa aproximadamente cada 1,65 segundos. Una variación importante o una identificación pendiente reactiva el análisis rápido. Las variaciones muy pequeñas pueden esperar hasta la siguiente revisión. Estos tiempos dependen de los fotogramas recibidos y del dispositivo.

La IA procesa directamente los recuadros de la captura y la interfaz consulta el estado cada 200 ms. No se guardan capturas. Las pruebas de frecuencia cuentan análisis y no miden la duración de la batería.

## Solo combate

En IA automática, la opción **Solo combate** está activada de inicio. Ajusta un recuadro por sprite. No depende del idioma, de menús concretos ni de barras de PS. Compara el movimiento fuera de ambos recuadros. Al inicio requiere dos lecturas estables si se detectan ambos lados o cuatro si solo aparece uno. Cada lado se actualiza por separado. Un cambio requiere tres lecturas, o cuatro si cambian las dos especies a la vez. Si un sprite desaparece, su ficha se conserva hasta cinco segundos sin borrar la otra. El filtro reduce lecturas accidentales, aunque una imagen fija fuera de combate todavía puede confundirse con un sprite.

Si un sprite queda parcialmente fuera del recuadro, el lector estima su escala por la distancia entre marcas de color. Se añadieron poses de Goodra de Hisui y referencias de espaldas alternativas. Un recorte extremo o un efecto todavía puede impedir la lectura.

## Formas de combate

En **Leer → IA automática**, cada lado confirma la especie y la forma en lecturas sucesivas. La ficha usa el número nacional y los datos de la variante, incluidas las defensas por tipo. La lectura por nombre conserva la especie base. En combate y en detalles se muestra el retrato local de la forma confirmada o elegida. Hay 151 animaciones Idle y 4 Walk de PMD, 16 GIF de combate y 54 imágenes fijas. Al desactivar el movimiento se muestra un solo cuadro. Los lotes 250–258 usan los identificadores de variantes y el lote 275 reserva las claves 11000 + tipo para Oricorio. Los sprites personalizados por número nacional siguen disponibles para las formas base. Las miniaturas de búsqueda representan la especie base. Ver créditos de variantes en Ajustes.

Pulsa la ficha y elige **Forma** para corregirla. La corrección afecta solo a ese lado hasta que cambie la especie o vuelvas a **Automática**. También puedes consultar variantes en la Pokédex. Si aparece **Forma ?**, los datos son los de la especie base mientras se confirma la variante.

El catálogo de PokeAPI incluye 221 variantes adicionales, aparte de los estilos de Oricorio. El banco de vectores original cubre 209, entre ellas 80 megas. El índice espacial completa las 92 megas. Una referencia no garantiza el reconocimiento en cada juego o pose. [Resultados por forma](../pruebas-megas.csv) con dibujos del mismo paquete de referencia en escenarios simulados, vistos desde ambos lados. También se comprobaron 504 casos de formas base y las dos capturas de combate a cinco resoluciones con el recorte estándar.

El índice native/models/forms.txt corresponde al orden exacto de referencias.gz. Cada fila guarda índice de vector, identificador de forma o especie base y tonos RGB en decimal. Al cambiar el banco de vectores hay que regenerar el índice. src/variants.json usa como clave el ID de PokeAPI y contiene especie nacional, etiquetas ES/EN, región, estadísticas, tipos, habilidades, altura y peso. Las formas nuevas usan el perfil nacional para evitar aplicar datos históricos de la especie base.

## Descargas · Downloads

**[Descargar APK para AYN](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-AYN.apk)** · **[Descargar APK universal](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-demo.apk)** · [Todas las versiones y SHA-256](https://github.com/lealk0/pokehelper/releases) · [Probar en el navegador](https://pokehelper-ten.vercel.app)

### Instalar en la AYN Thor
 
Instalación desde Android 7. La captura requiere Android 10 o posterior.

1. Abre este README en el navegador de la consola y pulsa **Descargar APK para AYN**. El archivo se llama `PokeHelper-AYN.apk`.
2. Ábrelo desde Descargas. Si Android pide autorización, permite temporalmente la instalación desde esa aplicación, vuelve y pulsa **Instalar**. Puedes retirar el permiso después en Ajustes → Aplicaciones → Acceso especial → Instalar aplicaciones desconocidas.
3. Abre PokeHelper desde el lanzador de la pantalla inferior. Prueba **Cambiar → Rival** para seleccionar otra especie. El APK incluye un detector experimental. La versión web sigue siendo manual.

Es una compilación de prueba con firma temporal. Si una futura actualización muestra un conflicto de firma, desinstalar la demo anterior borra las preferencias locales. No hace falta root. Usa el APK de este repositorio y mantén Play Protect activo.

## IA automática · Android

Abre un combate individual y toca **Leer → IA automática**. Autoriza compartir la pantalla del juego, comprueba las zonas y pulsa **Iniciar detección**. Las zonas iniciales suponen un juego 4:3 centrado como en Añil. Para otro diseño, elige Tú o Rival y arrastra de esquina a esquina. La calibración se conserva por perfil y proporción de pantalla, separada de los métodos anteriores. **Otros modos** permite elegir Nombres, Mixto y los demás métodos desde la vista previa.

El recuadro indica dónde buscar. La IA localiza los bordes del sprite e intenta centrarlo y ampliar el recorte antes de identificarlo. Si el Pokémon cambia de tamaño, deja la zona en su sitio. Evita incluir otro Pokémon en el mismo recuadro. Si el fondo tiene mucho detalle, ajusta la zona para reducir el ruido. Este cambio solo afecta al modo IA automática.

PokeVision 1025 v2 reconoce la especie por el sprite de espalda del jugador y el frontal del rival, sin apodos ni muestras manuales. El modelo se ejecuta en el dispositivo. Requiere dos lecturas coincidentes. Si no se confirma una especie, aparecerá Sin identificar después de una pausa breve. Con **Cambiar** puedes fijar un lado (M) y mantener el otro en automático. Para soltarlo, vuelve a Cambiar y selecciona Volver a detección automática.

La adaptación para Android usa ONNX Runtime, vectores de referencia y puntos SIFT de OpenCV con un máximo de 80 candidatos por lado. Se omite la búsqueda exhaustiva de contornos del prototipo de escritorio para reducir el cómputo. Las formas, los efectos y los recortes pueden inducir errores. No se mide aquí el rendimiento en una AYN real. El APK de AYN es ARM64. Para otras arquitecturas utiliza el universal.

Referencias del modelo de reconocimiento de uso experimental y no comercial: Pokémon Showdown (https://play.pokemonshowdown.com/sprites/), proyectos de sprites de Smogon y Generation 9 Resource Pack v3.3.8 de Pokémon Essentials (https://eeveeexpo.com/resources/1101/). Los créditos de SpriteCollab para las animaciones de la interfaz están en Ajustes. Se incluyen pesos y descriptores numéricos. Las capturas de prueba no se distribuyen.

## Nuzlocke · Equipo (Pokémon Añil)

1. Abre el menú del equipo en el juego. En PokeHelper toca **Leer → Nuzlocke · Leer equipo** y acepta la captura. Elige un perfil distinto por partida.
2. Toca el apodo azul que quieras ajustar. Arrastra el recuadro para moverlo o la esquina blanca para cambiar su tamaño. Las flechas, An y Al ajustan posición, ancho y alto. Pulsa **Solo uno** para activar **Los 6** y ajustar los seis del mismo tipo. **Pantalla** permite redefinir el área del juego y reinicia la cuadrícula. Al escanear se guarda el ajuste en el perfil.
3. Pulsa **Escanear equipo**. Revisa cada apodo y especie. Busca la especie por nombre o número. El lector recupera las especies de apodos guardados. Quita huecos vacíos con ×. No se permiten apodos repetidos.
4. Pulsa **Confirmar equipo**. Abre un combate y toca **Ya estoy en combate**. Marca tu apodo y el nombre del rival, sin nivel ni PS. Pulsa **Iniciar detección**.
5. Al cambiar de integrante, el OCR consulta las asociaciones confirmadas. Los desconocidos quedan pendientes. Vuelve a escanear tras una evolución o un cambio de equipo.

Antes de iniciar la captura, **Leer → Importar equipo privado → Elegir JSON** permite cargar un equipo local en el perfil activo. El archivo contiene una lista `members` de hasta seis objetos con `nickname`, `id` y un patrón opcional `icon`.

El escáner de equipo solo procesa los seis apodos. También puedes escribirlos a mano. Las asociaciones se guardan por perfil y se pierden al desinstalar.

## Detector experimental en Android 10 o posterior

1. Abre un combate individual en la pantalla principal y mantén PokeHelper visible abajo. Pulsa **Leer → Iniciar captura** y acepta el permiso de Android. Si puedes elegir, comparte el juego.
2. Verifica que la vista previa muestre el combate. Si aparece otra pantalla, detén la captura. Si la vista está negra, comprueba si el juego permite grabar pantalla. No hay selección forzada de pantallas secundarias.
3. Selecciona Pokémon Añil, GB / GBC, GBA, DS o un perfil propio. Usa perfiles separados para juegos con gráficos o posiciones diferentes.
4. Elige un modo. **Nombres** conserva la lectura por OCR de ambos lados. **Nuzlocke · Equipo** usa los apodos confirmados del menú de equipo. **Espalda + OCR** lee tu sprite de espaldas y el nombre del rival. **Sprites** solo usa imágenes y necesita referencias de ambos lados. **Mixto** da prioridad a tu sprite y al nombre rival, con el otro método como respaldo. Si un apodo coincide con otra especie, usa Nuzlocke para evitar esa confusión.
5. Selecciona cada zona y arrastra el recuadro. Para nombres excluye nivel y PS. Para sprites usa un área estable alrededor del personaje, con un margen pequeño sin barras, texto ni otros personajes.
6. Con la zona de sprite seleccionada, busca el nombre real o número nacional y toca **+** en la especie. Esto guarda un patrón de forma y color para ese perfil y lado. Se conservan hasta cuatro poses por especie y lado. En **Referencias** puedes eliminar errores. Una imagen de frente no sirve como referencia de espalda.
7. Pulsa **Iniciar detección** o **Leer nombres**. El detector requiere dos lecturas coincidentes. Para añadir otra especie o una pose de DS, pulsa **● 2D → Calibrar / enseñar** con el nuevo Pokémon visible. Usa **Actualizar** para cambiar la captura. Detén la lectura al salir del combate.

El detector visual compara referencias enseñadas localmente. La colección de sprites de la interfaz es ilustrativa y no funciona como modelo universal para otros estilos. Cuando falta una referencia o hay ambigüedad, el modo visual indica que está buscando. El perfil de pantalla y el de datos son independientes. Sin reconocimiento de combates dobles ni modelado 3D. Los efectos, las sombras, los fondos detallados, las animaciones, la escala y los cambios de estilo pueden afectar al resultado.

La captura se procesa en memoria y termina al ocultar la app o pulsar Detener. Solo se persisten las áreas, las preferencias y los patrones que guardas expresamente. No hay detección automática de menús. Evita mostrar información privada. La precisión en hardware real no está medida.

### Cambios de rival en directo

Para Pokémon Añil prueba **Nuzlocke** o **Nombres**. Ajusta **Rival · Nombre** sobre el nombre, dejando fuera nivel, PS e iconos. Inicia la detección una sola vez. Mientras PokeHelper siga visible, la tarjeta y los detalles abiertos desde el combate siguen al rival. Las fichas abiertas desde la Pokédex permanecen en la especie consultada.

Con la captura activa, **Cambiar → Tu Pokémon** fija tu especie (M) sin detener la lectura del rival. **Cambiar → Tu Pokémon → Volver a detección automática** quita la selección fija. También puedes fijar al rival y devolverlo al modo automático de forma independiente. En modo Sprites solo se reconocen las especies enseñadas para ese lado y perfil.

En los modos sin IA, el lector comprueba cambios visuales cada 100 ms como máximo cuando recibe fotogramas. Al detectar cambios acelera las lecturas de ese lado. Las áreas estables se vuelven a leer tras 650 ms. La interfaz consulta los resultados cada 75 ms y requiere dos lecturas distintas coincidentes. Estos intervalos internos no garantizan una latencia en la consola. Una lectura aislada no borra la ficha. Se mantiene hasta dos segundos desde la última coincidencia y cambia directamente al confirmar otra especie. Sin fotogramas recientes, el resultado caduca.

### Cuando un botón o una barra tapa el sprite

La versión 0.7 compara también zonas visibles de la imagen. Vuelve a enseñar las especies aprendidas en 0.6 para guardar este patrón adicional. Mantén el encuadre del sprite estable y usa una vista sin obstáculos al enseñar si está disponible.

Para elementos fijos, entra en **● 2D → Calibrar / enseñar**, elige **Tú · Sprite** o **Rival · Sprite**, pulsa **Ignorar zona** y arrastra sobre el elemento que estorba. Puedes marcar hasta cuatro zonas por lado, en amarillo. **Deshacer** quita la última. Pulsa **Iniciar detección** para guardar el perfil. Si enseñas con zonas excluidas, la referencia no contiene esas partes. Vuelve a enseñarla para recuperarlas. Las exclusiones no afectan al OCR.

La detección parcial es experimental. Si queda poca información visible, mueve los controles táctiles o espera a que termine el efecto. Los cambios de firma de las versiones de prueba pueden requerir desinstalar y perder la calibración local.

## Pokédex Nacional

En **Juegos → Nacional** se usan los valores de referencia de la generación IX. Los perfiles de las generaciones III y IV aplican los cambios históricos disponibles. Las especies posteriores al perfil se marcan con IX. Los filtros usan la generación de debut de la especie y los tipos correspondientes al perfil.

Busca por nombre en inglés o español, con o sin acentos, o por número exacto. Prueba `#025`, `Nidoran F` o `Pecharunt`. Desde la ficha puedes asignar la especie a cualquiera de los dos lados. Los multiplicadores se calculan por tipos, sin aplicar habilidades. Las familias evolutivas no indican requisitos ni disponibilidad en cada juego. No hay selección de formas regionales, megas ni movimientos en esta versión.

Para regenerar los datos, usa `python scripts/dex.py /ruta/a/pokeapi/data/v2/csv` y luego `npm test`. Los JSON quedan incluidos en el APK.

## Sprites integrados

La app incluye gráficos para las 1025 especies desde el primer inicio. Las páginas de la Pokédex y el combate cargan grupos locales de 40 especies bajo demanda. Para las 37 especies que solo tenían retrato, fullbody.zip añade 37 sprites completos de Pokémon Showdown y 20 GIF. Los PNG se usan en miniaturas, con movimiento reducido y cuando falta la animación. El índice de equipo conserva los retratos originales. Hay cuatro variantes disponibles en lugar de la forma base (0668, 0870, 0999 y 1008).

Revisa **Ajustes → Créditos de sprites** o el [listado por especie](../src/CREDITOS.txt). Gráficos de PMD SpriteCollab. Uso no comercial y atribución obligatoria. Los retratos y algunos cuadros estáticos llevan un desplazamiento de un píxel. Se conservan las vistas frontal y diagonales y los tiempos de las secuencias.

## Sprites propios

Abre **Ajustes → Importar ZIP**. Puedes añadir lotes de imágenes autorizadas de hasta 64 MB por ZIP. El nombre numérico corresponde al número nacional entre 1 y 1025. El importador admite ceros iniciales.

- `025.gif` y `025.webp` conservan la animación del archivo.
- `0025/Idle.png` admite una tira horizontal de cuadros cuadrados o una hoja de ocho direcciones con cuadros cuadrados y hasta cuatro columnas sin metadatos.
- Para hojas más complejas, usa `0025/Idle-Anim.png` con `0025/AnimData.xml` en la misma carpeta. Se lee la animación Idle con FrameWidth, FrameHeight y Durations en unidades de 1/60 s. Se aceptan una u ocho filas.
- Solo se carga una imagen por número. Usa las formas predeterminadas. Los archivos no compatibles se omiten. Cada imagen debe pesar como máximo 2 MB y el total extraído no puede superar 96 MB.

La app guarda las imágenes en IndexedDB en este dispositivo. Importar otro lote reemplaza solo los números incluidos. Las imágenes del navegador y del APK se guardan por separado. Conserva el ZIP original para reinstalaciones. Usa **Restaurar originales** para quitar las personalizaciones. Los números sin personalizar usan los sprites incluidos.

## Desarrollo

Node 22.14+ o 24, npm. Ejecuta `npm ci`, `npm test`, `npm run dev`. Con `npm run build` se valida TypeScript y se genera dist para Vercel (Vite). No requiere claves.

### Android

Con JDK 21 y Android SDK 35, después de compilar la web, ejecuta `npm run android:prepare` y después `cd android && bash gradlew assembleDebug`. El proyecto nativo se genera desde Capacitor. El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

[Android demo en GitHub Actions](https://github.com/lealk0/pokehelper/actions/workflows/android.yml) permite publicar otra compilación desde main con **Run workflow**. Verifica la firma y genera SHA256SUMS.txt antes de crear la versión pública. No uses esta firma temporal para distribución estable.

## Alcance

React + TypeScript + Tailwind. La Pokédex Nacional contiene las 1025 especies de las generaciones I a IX, una forma predeterminada por especie. Las barras usan una escala común de 255. Las debilidades se basan solo en los tipos. Los perfiles son selectores de datos de prueba, sin verificación de compatibilidad. Los paquetes locales están en public/art. Las preferencias y el par de especies se guardan en localStorage. Sin servicios externos en ejecución. El APK incluye la interfaz y los datos locales para uso sin conexión. La captura depende de MediaProjection y el reconocimiento latino incluido de ML Kit. Requiere verificación con hardware real.

## Créditos

Datos de [PokeAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv). Proyecto independiente sin afiliación oficial con Pokémon. Jersey 25 vía Fontsource (SIL OFL 1.1, ver public/Jersey-25-LICENSE.txt). Gráficos y créditos de [PMD SpriteCollab](https://sprites.pmdcollab.org/) bajo [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) para las contribuciones de la comunidad.
