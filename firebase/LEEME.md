# USAR COL-18 — Versión Firebase

Es la misma app que la versión de Google Apps Script. Cambia el lugar donde se guardan los datos.

- **Pantallas:** son las mismas de la versión de Apps Script (v14).
- **Datos:** se guardan en Firebase (proyecto `usar-col-18`), en vez de la Hoja de Google.
- **Dirección de la app:** https://jvelasco91-cyber.github.io/usar-col18/firebase/
- **La versión de Google** sigue funcionando aparte, sin cambios.

Ninguno de los archivos de esta carpeta guarda datos personales. Los datos viven solo en Firebase.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La app (pantallas). Se genera a partir de la versión v14 de Apps Script. |
| `fb-api.js` | Recibe lo que pide cada pantalla y lo guarda o lee en Firebase. Reemplaza al servidor de Apps Script. |
| `fb-config.js` | Identificación pública del proyecto Firebase. No es una contraseña. |
| `firestore.rules` | Reglas de seguridad: quién puede ver o editar cada cosa. Se pegan en la consola. |
| `sw.js`, `manifest.webmanifest` | Permiten instalar la app en el celular y abrirla sin señal. |
| `lib/` | Librerías de Firebase (versión 11.10.0). |

## Cómo se guardan los datos (Firestore)

| Colección | Contenido | Quién la ve |
|---|---|---|
| `personal` | Hoja de vida sin datos médicos/privados | Cualquier integrante con sesión |
| `privado` | EPS, vacunas, enfermedades, dirección… | La propia persona y los administradores |
| `publico` | Solo los datos de emergencia del QR del carnet | Cualquiera que escanee el QR |
| `fotos` | Foto del carnet | Igual que `publico` |
| `admins` | Cédulas de administradores | Solo se edita desde la consola |
| `formatos` | Formatos INSARAG | Según el rol (ej. PACIENTE solo médicos) |
| `ingreso`, `ingresoLog` | Control de ingreso por QR | JO, LC, CR registran; líderes consultan |

## Puesta en marcha (una sola vez, en console.firebase.google.com)

1. **Authentication → Método de acceso → Correo electrónico/contraseña → Habilitar.**
2. **Authentication → Configuración → Dominios autorizados → Agregar** `jvelasco91-cyber.github.io`.
3. **Firestore Database → Crear base de datos → modo producción.**
4. **Firestore → Reglas:** borrar lo que haya y pegar todo el contenido de `firestore.rules`. Luego dar clic en **Publicar**.
5. **Firestore → Datos → Iniciar colección** con el ID `admins`. Crear un documento con ID igual a la cédula del administrador. Debe tener un campo `activo` (booleano) = `true`.
6. **Configuración del proyecto → Tus apps → Web**: registrar la app y copiar el bloque `firebaseConfig` dentro de `fb-config.js`.

## Pasar el personal que ya existe

1. El administrador se registra en la versión Firebase con su cédula, o usa "Activar mi cuenta".
2. En la app, abrir **Panel de administrador → Datos → Importar** y elegir el archivo `importar-personal-firebase.json`. Ese archivo está en Drive, carpeta "04 Documentación". **Nunca** se sube a GitHub.
3. Cada integrante entra una vez por **"Activar mi cuenta"**, con su cédula, y crea su contraseña. Las contraseñas de la versión de Google no se copian.

## Tareas del día a día

- **Agregar un administrador:** crear un documento en `admins` con su cédula (paso 5).
- **Alguien olvidó su contraseña:**
  1. En Authentication → Usuarios, borrar al usuario `<cédula>@usar-col18.app`.
  2. La persona entra por "Activar mi cuenta" y crea una contraseña nueva. Sus datos no se pierden.
- **Sacar todo a Excel:** Panel de administrador → Datos → Exportar (CSV).
- **Ver o corregir datos a mano:** Firestore → Datos.

## Costos

El plan gratuito (Spark) alcanza para el equipo:

- 50.000 lecturas al día.
- 20.000 escrituras al día.
- 1 GB de datos.

Las fotos se guardan dentro de Firestore, así que no hace falta Cloud Storage ni tarjeta de crédito.

## Actualizar la app

`index.html` se genera con `construir.py` a partir de la última versión de Apps Script. Los demás archivos se editan directamente. Al publicar un cambio en la rama `main`, GitHub Pages lo pone en línea en 1 o 2 minutos. Para volver atrás, se revierte el commit.
