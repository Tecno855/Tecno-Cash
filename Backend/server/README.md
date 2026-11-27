# Servidor de TecnoCash (Express + MySQL)

Conecta la aplicación con la base de datos `tecno_cash`: registro, inicio de sesión,
usuarios y roles, comentarios y su respuesta, proveedores y empresas proveedoras.
Los productos, ventas y demás secciones siguen usando `json-server` (`npm run api`).

## Primera vez
1. En XAMPP enciende **MySQL** e importa/crea la base con `tecno_cash_completo.sql`.
2. `npm install`
3. `npm run reset-passwords` (deja contraseñas de prueba a los usuarios sin contraseña).
4. `npm run dev:all` (levanta json-server en :3000, este servidor en :4000 y la web).

Si solo quieres el servidor: `npm run server`.

## Usuarios de prueba (inician sesión con el correo)
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@tecnocash.com | Admin123* |
| Empleado | alejandra.gutierrez@email.com | Empleado123* |
| Cliente | freddy.duque@email.com | Cliente123* |
| Cliente | juan.perez@email.com | Cliente123* |

## Configuración
Por defecto usa XAMPP (`root` sin contraseña, base `tecno_cash`, puerto 4000).
Para cambiarlo copia `.env.example` como `.env`.

## Rutas principales (`/api`)
- `POST /auth/registro`, `POST /auth/login`
- `GET /usuarios`, `PATCH /usuarios/:id` (incluye `rol`), `DELETE /usuarios/:id`, `GET /roles`
- `GET /comentarios`, `POST /comentarios` (cliente), `PATCH /comentarios/:id/responder` (empleado/admin)
- `/proveedores` y `/empresas-proveedoras`: CRUD (administrador)
