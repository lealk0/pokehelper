# PokeHelper · 0.1.0

Simulador web para la pantalla secundaria de la AYN Thor. Abre directamente el combate. Pulsa una columna para consultar sus detalles o usa Cambiar para elegir un lado y buscar por número o nombre. Ajustes permite cambiar de idioma, desactivar el movimiento y restablecer el ejemplo.

## Desarrollo

Node 22.14+ o 24, npm. Ejecuta `npm ci`, `npm test`, `npm run dev`. Con `npm run build` se valida TypeScript y se genera dist para Vercel (Vite). No requiere claves.

## Alcance

React + TypeScript + Tailwind. src/data.ts contiene ocho registros locales de demostración para las generaciones III y IV. Las barras usan una escala común de 255. Las debilidades se basan solo en los tipos. Los perfiles son selectores de datos de prueba, sin verificación de compatibilidad. src/Sprite.tsx dibuja criaturas originales provisionales. Las preferencias y el par de especies se guardan en localStorage. Sin servicios externos en ejecución. Sin caché de instalación offline, captura, OCR, APK ni pruebas en consola física. En una integración futura, el proveedor nativo deberá entregar identificadores de especie validados independientemente para cada lado.

## Créditos

Ejemplos de Venusaur y Charizard del documento de diseño. Datos de ejemplo de la serie Pokémon, sin afiliación oficial. Pixelify Sans vía Fontsource (SIL OFL 1.1, ver public/Pixelify-Sans-LICENSE.txt). No se incluyen ilustraciones de terceros.
