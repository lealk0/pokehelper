# PokeHelper · 0.1.0

Simulador web y Android para la pantalla secundaria de la AYN Thor. Abre directamente el combate. Pulsa una columna para consultar sus detalles o usa Cambiar para elegir un lado y buscar por número o nombre. Ajustes permite cambiar de idioma, desactivar el movimiento y restablecer el ejemplo.

## Descargas · Downloads

**[Descargar APK para Android](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-demo.apk)** · [Todas las versiones y SHA-256](https://github.com/lealk0/pokehelper/releases) · [Probar en el navegador](https://pokehelper-ten.vercel.app)

### Instalar en la AYN Thor

1. Abre este README en el navegador de la consola y pulsa **Descargar APK para Android**. El archivo se llama `PokeHelper-demo.apk`.
2. Ábrelo desde Descargas. Si Android pide autorización, permite temporalmente la instalación desde esa aplicación, vuelve y pulsa **Instalar**. Puedes retirar el permiso después en Ajustes → Aplicaciones → Acceso especial → Instalar aplicaciones desconocidas.
3. Abre PokeHelper desde el lanzador de la pantalla inferior. Prueba **Cambiar → Rival** para seleccionar otra especie. La demo se controla manualmente y no lee la pantalla superior.

Es una compilación de prueba con firma temporal. Si una futura actualización muestra un conflicto de firma, desinstalar la demo anterior borra las preferencias locales. No hace falta root. Usa el APK de este repositorio y mantén Play Protect activo.

## Desarrollo

Node 22.14+ o 24, npm. Ejecuta `npm ci`, `npm test`, `npm run dev`. Con `npm run build` se valida TypeScript y se genera dist para Vercel (Vite). No requiere claves.

### Android

Con JDK 21 y Android SDK 35, después de compilar la web, ejecuta `npm run android:prepare` y después `cd android && bash gradlew assembleDebug`. El proyecto nativo se genera desde Capacitor. El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

[Android demo en GitHub Actions](https://github.com/lealk0/pokehelper/actions/workflows/android.yml) permite publicar otra compilación desde main con **Run workflow**. Verifica la firma y genera SHA256SUMS.txt antes de crear la versión pública. No uses esta firma temporal para distribución estable.

## Alcance

React + TypeScript + Tailwind. src/data.ts contiene ocho registros locales de demostración para las generaciones III y IV. Las barras usan una escala común de 255. Las debilidades se basan solo en los tipos. Los perfiles son selectores de datos de prueba, sin verificación de compatibilidad. src/Sprite.tsx dibuja criaturas originales provisionales. Las preferencias y el par de especies se guardan en localStorage. Sin servicios externos en ejecución. El APK incluye la interfaz y los datos locales para uso sin conexión. Sin captura, OCR ni pruebas en consola física. En una integración futura, el proveedor nativo deberá entregar identificadores de especie validados independientemente para cada lado.

## Créditos

Ejemplos de Venusaur y Charizard del documento de diseño. Datos de ejemplo de la serie Pokémon, sin afiliación oficial. Pixelify Sans vía Fontsource (SIL OFL 1.1, ver public/Pixelify-Sans-LICENSE.txt). No se incluyen ilustraciones de terceros.
