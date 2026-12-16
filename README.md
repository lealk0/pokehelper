# PokeHelper · 0.4.0

Simulador web y Android para la pantalla secundaria de la AYN Thor. Abre directamente el combate. Pulsa una columna para consultar sus detalles o usa Cambiar para elegir un lado y buscar por número o nombre. Ajustes permite cambiar de idioma, desactivar el movimiento y restablecer el ejemplo.

## Descargas · Downloads

**[Descargar APK para Android](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-demo.apk)** · [Todas las versiones y SHA-256](https://github.com/lealk0/pokehelper/releases) · [Probar en el navegador](https://pokehelper-ten.vercel.app)

### Instalar en la AYN Thor

1. Abre este README en el navegador de la consola y pulsa **Descargar APK para Android**. El archivo se llama `PokeHelper-demo.apk`.
2. Ábrelo desde Descargas. Si Android pide autorización, permite temporalmente la instalación desde esa aplicación, vuelve y pulsa **Instalar**. Puedes retirar el permiso después en Ajustes → Aplicaciones → Acceso especial → Instalar aplicaciones desconocidas.
3. Abre PokeHelper desde el lanzador de la pantalla inferior. Prueba **Cambiar → Rival** para seleccionar otra especie. La demo se controla manualmente y no lee la pantalla superior.

Es una compilación de prueba con firma temporal. Si una futura actualización muestra un conflicto de firma, desinstalar la demo anterior borra las preferencias locales. No hace falta root. Usa el APK de este repositorio y mantén Play Protect activo.

## Pokédex Nacional

En **Juegos → Nacional** se usan los valores de referencia de la generación IX. Los perfiles de las generaciones III y IV aplican los cambios históricos disponibles. Las especies posteriores al perfil se marcan con IX. Los filtros usan la generación de debut de la especie y los tipos correspondientes al perfil.

Busca por nombre en inglés o español, con o sin acentos, o por número exacto. Prueba `#025`, `Nidoran F` o `Pecharunt`. Desde la ficha puedes asignar la especie a cualquiera de los dos lados. Los multiplicadores se calculan por tipos, sin aplicar habilidades. Las familias evolutivas no indican requisitos ni disponibilidad en cada juego. No hay selección de formas regionales, megas ni movimientos en esta versión.

Para regenerar los datos, usa `python scripts/dex.py /ruta/a/pokeapi/data/v2/csv` y luego `npm test`. Los JSON quedan incluidos en el APK.

## Sprites integrados

La app incluye gráficos para las 1025 especies desde el primer inicio. Las páginas de la Pokédex y el combate cargan grupos locales de 40 especies bajo demanda. Los 37 retratos con movimiento sustituyen a las animaciones de cuerpo completo que faltaban. Hay cuatro variantes disponibles en lugar de la forma base (0668, 0870, 0999 y 1008).

Revisa **Ajustes → Créditos de sprites** o el [listado por especie](src/CREDITOS.txt). Gráficos de PMD SpriteCollab. Uso no comercial y atribución obligatoria. Los retratos y algunos cuadros estáticos llevan un desplazamiento de un píxel. Se conservan las vistas frontal y diagonales y los tiempos de las secuencias.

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

React + TypeScript + Tailwind. La Pokédex Nacional contiene las 1025 especies de las generaciones I a IX, una forma predeterminada por especie. Las barras usan una escala común de 255. Las debilidades se basan solo en los tipos. Los perfiles son selectores de datos de prueba, sin verificación de compatibilidad. Los paquetes locales están en public/art. Las preferencias y el par de especies se guardan en localStorage. Sin servicios externos en ejecución. El APK incluye la interfaz y los datos locales para uso sin conexión. Sin captura, OCR ni pruebas en consola física. En una integración futura, el proveedor nativo deberá entregar identificadores de especie validados independientemente para cada lado.

## Créditos

Datos de [PokeAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv). Proyecto independiente sin afiliación oficial con Pokémon. Pixelify Sans vía Fontsource (SIL OFL 1.1, ver public/Pixelify-Sans-LICENSE.txt). Gráficos y créditos de [PMD SpriteCollab](https://sprites.pmdcollab.org/) bajo [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) para las contribuciones de la comunidad.
