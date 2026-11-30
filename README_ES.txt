ELITE BARCODE - PAQUETE INICIAL
================================

Qué incluye
-----------
- Aplicación web progresiva (PWA).
- Catálogo local guardado en IndexedDB.
- Registro, edición, búsqueda y eliminación de productos.
- Lectura con cámara mediante BarcodeDetector cuando el navegador lo soporte.
- Registro manual como alternativa.
- Exportación e importación de copias JSON para transferir productos entre celulares.
- Caché de archivos para abrir la aplicación sin conexión después de instalarla y cargarla una primera vez.

IMPORTANTE SOBRE INSTALACIÓN
----------------------------
Este paquete es el código fuente, no una aplicación nativa .ipa o .apk.
Para instalar una PWA y permitir el uso de cámara y service worker, el navegador exige un origen seguro:
HTTPS (o localhost durante desarrollo). Por eso, aunque el catálogo y la aplicación funcionan
sin conexión después de la primera carga, se necesita publicar estos archivos una vez en un
alojamiento estático HTTPS gratuito o servirlos desde un equipo local con HTTPS para realizar
la instalación inicial.

No se necesita una base de datos MySQL ni un servidor PHP: los registros se guardan en el
almacenamiento local del navegador de cada celular.

iPhone y Android
----------------
- Android: abre la dirección HTTPS en Chrome y usa "Instalar aplicación" o "Añadir a pantalla de inicio".
- iPhone: abre la dirección HTTPS en Safari, pulsa Compartir y luego "Añadir a pantalla de inicio".
- Abre la aplicación instalada una vez con conexión para que el service worker guarde los archivos.
- Después de esa primera carga, la interfaz y los datos existentes estarán disponibles sin Internet.

CÁMARA Y COMPATIBILIDAD
-----------------------
La lectura en cámara utiliza la API BarcodeDetector del navegador. Esta API no está disponible
en todas las versiones de Safari/iOS. Si no está disponible, la aplicación ofrece ingreso manual
del número impreso debajo del código. Para garantizar escaneo por cámara en iPhone y Android
en una siguiente versión, se debe incorporar una biblioteca de lectura compatible empaquetada
localmente dentro de la aplicación (sin depender de CDN).

TRANSFERIR CATÁLOGO ENTRE TELÉFONOS
-----------------------------------
En el teléfono de origen: pestaña Copias > Descargar copia de seguridad.
Pasa el archivo JSON al otro teléfono.
En el teléfono destino: pestaña Copias > Importar catálogo > seleccionar el JSON > Importar.
Cada dispositivo conserva su propia copia local.

SEGURIDAD Y COPIAS
------------------
Los datos se almacenan en el navegador del dispositivo y no se suben a un servidor.
No borres los datos del sitio/navegador sin exportar primero una copia.
Esta versión inicial no incluye autenticación, cifrado ni sincronización automática.
