# Conexión a la base de datos — cambios

## Cómo aplicarlo
1. Copia las carpetas `Backend/` y `Proyecto/` de este ZIP **encima** de las de tu proyecto (reemplaza los archivos).
2. No hace falta importar otro SQL: al iniciar, el servidor ejecuta `migrate.js`, que ajusta la base solo.
3. Si ya tenías el proyecto corriendo, reinicia el servidor: `npm run server` (ahora funciona desde `Proyecto/`; antes apuntaba a una carpeta inexistente).
   - `npm run dev:all` levanta servidor + frontend (ya no usa json-server).

## Cambios en la base de datos (automáticos, idempotentes)
- `chat_bot`: `id_cliente`, `botones` y `siguiente_paso` ahora aceptan vacío; textos más largos (255/500). Antes la pantalla del chatbot no podía guardar pasos.
- `productos`: columna nueva `epr_id` (empresa proveedora que lo registró) con llave foránea.
- Se quitó de `migrate.js` el re-agregado de columnas de `empresa_domiciliarios` que el SQL nuevo ya no usa.
- Los tipos de comentario y categorías iniciales solo se siembran si la tabla está **vacía** (antes reaparecían lo que borrabas).

## Lo que estaba sin conectar y ahora usa MySQL
| Pantalla / función | Antes | Ahora |
|---|---|---|
| Registro de empresas | json-server (`localhost:3000`) | `POST /api/auth/registro-empresa` (contraseña cifrada con scrypt) |
| Tipos de comentario | datos de mentira (`USAR_MOCK`) | `/api/tipo_comentarios` |
| Roles (editar/eliminar) | la API no tenía las rutas | `PATCH/DELETE/POST /api/roles` (los 3 roles base quedan protegidos) |
| Panel empresa proveedora: productos | `/api/proveedor/productos` no existía | CRUD real, cada empresa ve solo lo suyo |
| Panel proveedor: pedidos e historial | enlaces `.html` rotos | `GET /api/proveedor/pedidos` (solo lectura) |
| Chatbot (widget y `/cliente/chatbot`) | respuestas fijas | lee los pasos de `chat_bot` (`GET /api/chatbot-reglas`) |
| "Cambiar mis datos" (carrito, pago, inicio, comentarios) | solo localStorage (¡guardaba la contraseña en el navegador!) | `PATCH /api/usuarios/:id`; la contraseña ya no se guarda en el navegador |
| Inventario | sin pantalla | nueva pantalla `/gestion_inventario` |
| Comprar a proveedores (`CompraProveedores`) | formato incompatible con la API | adaptada a `/api/compras` |
| Tarjetas del panel admin | muchas a `.html` inexistentes | todas a pantallas React reales |

## Correcciones adicionales
- Una **empresa domiciliaria ya no puede** crear, editar, borrar ni asignar domiciliarios de **otra** empresa (antes podía cambiarles la contraseña).
- Al completar una entrega, la **venta** pasa a "Completada" (se había perdido en la versión anterior).
- Estado de domiciliario "Inactivo" (no existe en el ENUM) ya no provoca error 500.
- Ruta `/gestion_entregas` ahora permite al Empleado (el backend ya lo permitía y el panel le mostraba la tarjeta).
- Eliminadas rutas duplicadas/muertas de `ventas.js` (`/domiciliarios`, `/mis-entregas`).
- Validaciones con mensajes claros (largos del chatbot, números del inventario) en vez de error 500.

## Rutas del panel admin: cada tarjeta ahora tiene su propia ruta
| Tarjeta | Ruta | Qué hace |
|---|---|---|
| Usuarios y roles | `/gestion_clientes` | Datos de las cuentas: editar, inactivar, eliminar (el rol se muestra, no se cambia aquí) |
| Empleados | `/gestion_empleados` | Solo empleados, con cargo, pago mensual y fecha de ingreso |
| Designación de roles | `/gestion_designacion_roles` | Asignar Cliente / Empleado / Administrador a cada usuario |
| Roles | `/gestion_roles` | Catálogo de roles |
| Ventas | `/gestion_ventas` | Pedidos |
| Detalle de ventas | `/gestion_detalle_ventas` (pantalla nueva) | Cada producto vendido: pedido, cliente, cantidad, subtotal (solo consulta) |

Las tres primeras usan la misma pantalla (`GestionClientes.jsx`) con un parámetro `modo`; así no se duplica código.
Backend nuevo: `GET /api/detalle-ventas`.

## Archivos `.env`
No existen en el proyecto y no hacen falta (el servidor usa valores por defecto válidos para XAMPP). Se agregaron `Backend/.env.example` y `Proyecto/.env.example`; cópialos como `.env` solo si necesitas cambiar algo.

## Recuperación de contraseña (nuevo)
Flujo: **¿Olvidó su contraseña?** → se escribe el correo → llega un enlace de un solo uso (vence en 30 min) → se crea la contraseña nueva → llega un aviso de "contraseña cambiada".

- **Pantallas:** `/recuperar_clave` (pide el correo) y `/restablecer_clave?token=...` (clave nueva). El enlace "¿Olvidó su contraseña?" del login (que apuntaba a un `.html` inexistente) ahora funciona, y se agregó también en los logins de domiciliario y de empresa.
- **Cuentas que cubre:** personas (cliente, empleado, administrador) y, si tienen correo guardado, domiciliarios y empresas. Cada una vuelve a su propio login al terminar.
- **API:** `POST /api/auth/olvide-clave`, `GET /api/auth/verificar-clave-token`, `POST /api/auth/restablecer-clave`.
- **Base de datos:** tabla nueva `recuperacion_clave` (se crea sola con `migrate.js`). Solo se guarda el *hash* del token.
- **Seguridad:** responde siempre igual exista o no el correo (no revela quién tiene cuenta); un enlace por cuenta (pedir otro invalida el anterior); un solo uso; límite de intentos (3 por correo y 10 por IP cada 15 min); cuentas inactivas no reciben enlace; las contraseñas se guardan con scrypt.
- **Importante:** las sesiones que ya estaban abiertas siguen valiendo hasta que vencen (2 h); el cambio de contraseña no las cierra.

### Para que lleguen correos de verdad
**Sin configurar nada funciona igual en modo pruebas:** el enlace se imprime en la consola donde corre `npm run server`, dentro de un bloque `[correo simulado]`. Para enviar correos reales, llena en `Backend/.env` las variables `SMTP_*` y `APP_URL` (ejemplo con Gmail en `Backend/.env.example`; Gmail exige una *contraseña de aplicación*, no la normal).

**Hay que correr `npm install` dentro de `Backend/`** (se agregó la librería `nodemailer`).

## Empleado y administrador ven la tienda con el diseño nuevo
Antes, al pulsar "Ver tienda" (o entrar a `/`, `/catalogo`, `/carrito`), el personal veía las pantallas antiguas. Ahora ven la misma interfaz que los clientes (`/cliente/*`), en **modo solo consulta**: sin Carrito ni Mis pedidos, con el botón de comprar desactivado ("Solo clientes compran") y un botón **← Volver al panel**. Comprar sigue siendo solo para clientes (el backend ya lo exigía).
Archivos: `App.jsx`, `routes/RedirigirCliente.jsx`, `routes/SoloClientes.jsx` (nuevo), `utils/utilidades.js`, `pages/cliente/ClienteLayout.jsx`, `pages/cliente/ClientePaginas.jsx`.

## Decisión de diseño que conviene confirmar
**Productos que registra una empresa proveedora**: nacen **inactivos** (no salen en la tienda) con estado "Pendiente". El personal los activa en *Gestión de productos*. El proveedor puede actualizar stock y marcar "Descontinuado", pero no publicarlos por su cuenta. Si prefieres que se publiquen directo, es un cambio de una línea en `proveedor-productos.js`.

## Pendiente / que no toqué
- `EvidenciaEntrega.jsx` y `DashboardProveedor.jsx` no están importados en ningún lado (código sin uso; no los borré).
- Carpeta `src/`, `public/`, `vite.config.js` y `db.json` sueltos en la raíz del proyecto parecen restos del proyecto original.
- `json-server` sigue como dependencia en `Proyecto/package.json` (ya no se usa).
- El carrito sigue en localStorage hasta que se paga (es intencional).

## Cómo lo verifiqué
Levanté MariaDB con tu `tecno_cash (17).sql`, corrí el backend real y probé ~110 casos contra la base (permisos por rol, validaciones, acceso cruzado entre empresas, stock tras compras/ventas/cancelaciones, flujo cliente → empresa → domiciliario → entrega con foto). Todos pasan. El frontend compila sin errores y todas las rutas `/api/...` que usa existen en el backend.

---
## Actualización sobre la versión "tecno-cash-react.zip" (3 dic 2026)

Se tomó tu versión nueva como base (login de proveedor, `PedidosCompraPanel`, compras solo Administrador, el empleado puede comprar) y se volvió a aplicar lo que le faltaba:

- **Panel admin sin rutas repetidas**: `Usuarios y roles` → `/gestion_clientes`, `Empleados` → `/gestion_empleados`, `Designación de roles` → `/gestion_designacion_roles` (`GestionClientes.jsx` con la prop `modo`).
- **Detalle de ventas**: vuelve la ruta `GET /detalle-ventas` en `ventas.js` y su tarjeta apunta a `/gestion_detalle_ventas`.
- **Recuperación de contraseña**: vuelven los mensajes en la consola del servidor (correo enviado / no hay cuenta con ese correo).
- **Corrección**: `/cliente` aceptaba solo `Cliente`, así que un empleado rebotaba entre `/` y `/cliente`. Ahora acepta `Cliente` y `Empleado`.

Se respetó lo del equipo: el empleado puede comprar (no se aplicó la vista "solo consulta"), `login-proveedor`, `compras` solo Administrador. No se incluye `.env`: conserva el tuyo en `Backend/.env`.

---
## Cambios del 3 dic 2026 (tarde)

**Login de empresas** — `scripts/migrate.js` amplía las columnas de contraseña a 255 caracteres; `routes/auth.js` comprueba que la contraseña quedó completa al registrar una empresa.

**Panel proveedor** — se quitó la tarjeta "Mis Productos" de `DashboardProveedor.jsx`. Además, `PanelUsuariosDP` ignoraba `renderVista`, por eso "Pedidos de Compra" y "Despachos" salían vacíos: ahora cada opción trae su `render`.

**Categoría y marca en Gestión de productos** — salen de `/api/categorias` y `/api/marcas` (las de Gestión de categorías y Gestión de marca), se recargan al abrir el formulario. La categoría es obligatoria.

**Tipos de comentario ↔ comentarios** — `GET /api/tipo_comentarios` es público; el formulario del cliente arma sus botones con los tipos de la base y envía `tipoId`; Gestión de comentarios tiene filtro por tipo.

**Chatbot** — ya estaba conectado (CRUD → tabla `chat_bot` → `/api/chatbot-reglas` → bot de la tienda); se verificó de punta a punta.

**Pedidos de compra: la empresa asigna, el proveedor despacha**
- Base: `compra.epr_id` (empresa destino) y `compra.prv_documento` ahora puede ser NULL ("Sin asignar"). La migración rellena `epr_id` de las compras existentes y actualiza la vista `vw_historial_compras`.
- Admin (Comprar a proveedores y Gestión de compras): el pedido se hace a una **empresa proveedora**.
- Empresa (Pedidos de compra): asigna cada pedido en proceso a uno de sus proveedores registrados (`PATCH /api/proveedor/pedidos/:id/asignar`).
- Proveedor (Despachos): ve solo lo que le asignaron y lo marca Completada o Cancelada (`PATCH /api/proveedor/pedidos/:id`); Cancelar revierte el inventario. Un pedido cerrado no se reabre.
- Seguridad: la cuenta de la empresa y la del proveedor comparten rol; ahora se distinguen (`soloEmpresaProveedora` / `soloProveedorPersona`), así un proveedor ya no puede crear contactos ni asignar pedidos.
