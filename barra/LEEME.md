# Barra Libre 2027

Contador de bebidas del grupo: un toque en el vaso y queda apuntado con su medida.

Con `config.js` en `null` arranca en **demostración** (datos inventados, fecha 31 de diciembre de 2027, no guarda nada). Añadiendo `?demo` a la dirección se ve la demostración también después de configurarla.

## Activarla (una vez, unos minutos)

1. Entra en https://console.firebase.google.com con tu cuenta de Google y pulsa **Crear un proyecto**. Nombre libre, sin Google Analytics. El plan gratuito (Spark) basta.
2. **Authentication > Comenzar > Correo electrónico/contraseña > Habilitar** (solo el primer interruptor).
3. **Firestore Database > Crear base de datos**, ubicación `eur3` (Europa), **modo de producción**.
4. En la pestaña **Reglas** de Firestore, sustituye todo por el contenido de `firestore.rules` y pulsa **Publicar**.
5. **Configuración del proyecto > Tus apps > Web (`</>`)**: registra la app y copia el objeto `firebaseConfig`.
6. En `config.js`, cambia `null` por ese objeto y publica. No es secreto: los permisos los ponen las reglas.

## Primer día

- Cada uno abre el enlace, toca su nombre y elige un PIN de 6 cifras. Desde entonces ese móvil entra solo.
- En iPhone conviene **primero** añadirla a la pantalla de inicio (Compartir > Añadir a pantalla de inicio) y entrar desde el icono: Safari y el icono guardan la sesión por separado.
- El nombre es de quien lo reclama primero. Cuando hayan entrado todos, desactiva los registros nuevos en **Authentication > Configuración > Acciones del usuario > Habilitar creación**.
- PIN olvidado: borra a ese usuario en **Authentication > Usuarios**, permite los registros un momento y que vuelva a entrar con otro PIN. Sus consumiciones no se pierden, porque van por nombre.

## Cómo se guarda

Firestore, colección `meses`, un documento por persona y mes (`aka_2027-03`). Cada consumición es un campo propio, así que dos móviles no se pisan. Todos leen; cada uno solo escribe lo suyo. Sin cobertura se guarda en el móvil y se sube al volver la conexión con la aplicación abierta. «Yo > Descargar copia» baja todo en CSV.

Las fotos van en la colección `fotos` (la de perfil, en `aka_perfil`), reducidas en el móvil a unos 300 KB como mucho (el plan gratuito da 1 GB en total). Si se cambia `firestore.rules`, hay que volver a pegarlo en la consola y publicarlo.

Copas para otros: la propuesta se guarda en el documento de quien la manda y la respuesta en el de quien la recibe, con el mismo id. Solo suma lo aceptado. El aviso para aceptarla sale siempre dentro de la aplicación y, si están activados, también en el móvil.

## Avisos en el móvil

Avisan al apuntarte otro una copa y al publicar alguien una foto o un texto (no con cada consumición). Un comentario avisa a quien publicó y a quienes ya habían comentado. `push.js` los firma y cifra en el móvil que los manda; `cartero.gs` los reenvía, porque el navegador no puede hablar directamente con Apple o Google.

1. En https://script.google.com, proyecto nuevo, pegar `cartero.gs`.
2. Implementar > Nueva implementación > Aplicación web. Ejecutar como: yo. Acceso: cualquier usuario.
3. Pegar la dirección, que acaba en `/exec`, en `BARRA_CARTERO` de `config.js` y subir la versión de `sw.js`.

Con `BARRA_CARTERO` vacío no hay avisos ni botones. En iPhone hace falta iOS 16.4 o más y entrar desde el icono de la pantalla de inicio. Pruebas: `node barra/push.test.js`.

## Cambiar cosas

Los precios del gasto estimado están junto a cada medida en `stats.js`.

Al publicar, sube el número de `V` en `sw.js`: así se actualizan solos los móviles que ya la tienen.

Bebidas, medidas y nombres están en `stats.js` (los nombres, también en `firestore.rules`). Prueba de los cálculos: `node barra/stats.test.js`.
