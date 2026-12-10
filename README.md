# API del Multiverso — OAuth + JWT + Roles

API REST en Node.js + Express para gestionar **Héroes**, **Misiones** y **Artefactos** (en memoria), con inicio de sesión mediante **GitHub o Google**, emisión de **JWT** y control de acceso por **rol**.

## Estructura

```
api-multiverso/
├── public/                 Interfaz web (HTML/CSS/JS)
├── src/
│   ├── app.js              Servidor Express
│   ├── config/roles.js     Asigna rol según el usuario del proveedor
│   ├── data/db.js          Arreglos en memoria
│   ├── middlewares/auth.js verificarToken + permitirRoles
│   └── routes/             auth, heroes, misiones, artefactos
├── tests/pruebas.js        Pruebas de integración y carga básica
├── Dockerfile · .dockerignore
├── .env.example
├── .gitignore              (node_modules/ y .env)
└── postman_collection.json
```

## Instalación

1. `npm install`
2. Copia `.env.example` como `.env` y rellénalo.
3. Crea la app OAuth de GitHub: **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/auth/github/callback`
   - Copia el Client ID y genera un Client Secret → pégalos en `.env`.
4. (Opcional) Google: en Google Cloud Console crea un *ID de cliente OAuth* tipo "Aplicación web" con la URI de redirección `http://localhost:3000/auth/google/callback`.
5. `npm run dev` y abre `http://localhost:3000`.

## Roles

| Rol | Cómo se obtiene | Puede |
|---|---|---|
| agente | Por defecto | Consultar (GET) |
| comandante | Tu usuario en `COMANDANTES` | Crear misiones, desplegar héroes, entregar artefactos |
| director | Tu usuario en `DIRECTORES` | Todo lo anterior + crear/editar héroes y artefactos |

El rol se guarda **dentro del JWT**, así que tras cambiar `.env` hay que reiniciar el servidor e iniciar sesión de nuevo.

## Endpoints

| Método | Ruta | Acceso |
|---|---|---|
| GET | /auth/github · /auth/google (`?modo=json` devuelve el JWT en JSON) | Público |
| GET | /api/perfil | Token válido |
| GET | /api/heroes · /api/heroes/:id | Token válido |
| POST · PUT | /api/heroes · /api/heroes/:id | director |
| GET | /api/misiones · /api/misiones/:id | Token válido |
| POST | /api/misiones | comandante, director |
| PATCH | /api/misiones/:id/asignar `{ "heroes": [1,3] }` | comandante, director |
| GET | /api/artefactos · /api/artefactos/:id | Token válido |
| POST | /api/artefactos | director |
| PATCH | /api/artefactos/:id/asignar `{ "heroeId": 2 }` | comandante, director |

Códigos: 400 datos inválidos · 401 sin token / token inválido / expirado · 403 rol insuficiente · 404 no existe.

## Los 5 escenarios para las capturas

Importa `postman_collection.json` en Postman.

1. **Sin token** → ejecuta *1. Sin token*. Respuesta **401** "no se envió token".
2. **Login con tercero** → abre en el navegador `http://localhost:3000/auth/github?modo=json`, acepta en GitHub y verás `{ token, usuario }`. Copia el token en la variable `token` de la colección.
3. **Token alterado** → ejecuta *2. Token alterado* → **401** "invalid signature". Para el **expirado**, pon `JWT_EXPIRES_IN=30s`, reinicia, inicia sesión y espera 30 s (o usa el botón *Token expirado* del modo diagnóstico de la web).
4. **403** → con tu usuario fuera de `COMANDANTES` y `DIRECTORES` (rol agente), ejecuta *4. Agente intenta crear misión*.
5. **200/201** → agrega tu usuario a `COMANDANTES`, reinicia, vuelve a iniciar sesión, actualiza el token y ejecuta *5a* (201) y *5b* (200).

En la interfaz web también puedes capturar: el login, las tarjetas, el panel de despliegue (200 o 403 según tu rol) y el modo diagnóstico.

## Guía para la defensa

**¿Cómo se conecta el login externo con el JWT?** (`src/routes/auth.routes.js`)
`/auth/github` redirige a GitHub con nuestro `client_id` y un `state` aleatorio. GitHub devuelve un `code` al callback; el backend lo cambia por un `access_token` usando el `client_secret`, consulta `api.github.com/user` y, con la identidad confirmada, `firmarJWT()` asigna el rol (`asignarRol` lee `DIRECTORES`/`COMANDANTES`) y firma con `jwt.sign(payload, SECRET_KEY, { expiresIn })`. El token de GitHub no sale del servidor; el cliente solo recibe nuestro JWT.

**¿Qué pasa dentro del middleware?** (`src/middlewares/auth.js`)
`verificarToken`: lee `Authorization`; si falta → 401. Si no tiene forma `Bearer <token>` → 401. `jwt.verify` recalcula la firma con `SECRET_KEY` y revisa `exp`: si expiró → 401 "Token expirado"; si la firma no coincide (token alterado) → 401 "Token inválido". Si todo está bien guarda el payload en `req.usuario` y llama `next()`.
`permitirRoles(...roles)`: compara `req.usuario.rol` con los roles permitidos de la ruta; si no está → 403; si está → `next()` y se ejecuta el controlador.

**¿Qué pasa si cambio SECRET_KEY o el token expira?**
Si cambia `SECRET_KEY`, todos los tokens emitidos antes quedan inválidos porque su firma se calculó con la clave anterior: `jwt.verify` responde "invalid signature" → 401 y hay que volver a iniciar sesión. Si el token expira, `jwt.verify` lanza `TokenExpiredError` → 401; la interfaz detecta el 401, borra el token guardado y regresa al login.

## Commits sugeridos

```
git init
git add .gitignore package.json .env.example && git commit -m "Configuración inicial y variables de entorno"
git add src/data src/app.js && git commit -m "Servidor Express y datos en memoria"
git add src/routes/heroes.routes.js src/routes/misiones.routes.js src/routes/artefactos.routes.js src/routes/validar.js && git commit -m "CRUD de héroes, misiones y artefactos con validaciones"
git add src/middlewares src/config && git commit -m "Middleware JWT y control por roles"
git add src/routes/auth.routes.js && git commit -m "Login con GitHub y Google que emite JWT"
git add public && git commit -m "Interfaz web con panel de despliegue y modo diagnóstico"
git add README.md postman_collection.json && git commit -m "Documentación y colección de Postman"
```
Antes de subir, verifica con `git status` que `.env` y `node_modules/` no aparecen.

## Despliegue con Docker

Requisitos: Docker (en Windows/Mac, Docker Desktop abierto) y Node 18+ para ejecutar las pruebas.

```bash
cp .env.example .env      # después edita .env y pon tu SECRET_KEY
docker build -t api-multiverso:v1.0 -t api-multiverso:latest .
docker run -d --name multiverso --env-file .env -p 3000:3000 api-multiverso:v1.0
docker ps
docker logs multiverso
npm test
```

La aplicación queda en `http://localhost:3000`. En `.env` no uses comillas ni comentarios al final de una línea (Docker los toma como parte del valor).

Para detener y eliminar el contenedor: `docker rm -f multiverso`

## Liberación

### Pruebas ejecutadas (`tests/pruebas.js`, contra el contenedor)
- **Funcionales / integración:** interfaz, consultas, creación y despliegue por rol.
- **Autenticación JWT:** sin token, formato inválido, alterado, expirado y firmado con otra clave (401).
- **Roles:** agente y comandante bloqueados en acciones no permitidas (403).
- **Errores:** datos, JSON o id inválidos (400); recurso o ruta inexistente (404).
- **Carga básica:** 200 peticiones (20 simultáneas) con promedio, p95 y máximo.
- **Logs:** método, ruta, código y tiempo de cada petición con `docker logs`.

Las pruebas firman tokens temporales con la `SECRET_KEY` local, por lo que no sustituyen la prueba manual del login con GitHub/Google.

### Cambio verificado (regresión)
Versión v1.1: se agrega `GET /api/health`. Se reconstruye la imagen, se reemplaza el contenedor y se ejecuta `node tests/pruebas.js --salud`. Criterio de aceptación: las 20 pruebas anteriores siguen correctas y la nueva responde 200 (21/21).

### Políticas de seguridad y control de cambios
- Secretos fuera del repositorio y de la imagen (`.gitignore`, `.dockerignore`, `--env-file`).
- `.env.example` sin valores reales; cada entorno usa su propio `.env` y su propia `SECRET_KEY`.
- `DIAGNOSTICO=false` en entornos publicados.
- El contenedor corre con el usuario `node`, no como root, y solo con dependencias de producción (`npm ci --omit=dev`).
- Los logs no incluyen tokens ni códigos OAuth.
- Cada versión se registra con commit, etiqueta de Git y etiqueta de imagen (`v1.0`, `v1.1`, `latest`). Solo se libera si pasan todas las pruebas.

### Herramientas
| Herramienta | Uso |
|---|---|
| Git / GitHub | Control de versiones y repositorio |
| Docker | Construcción, etiquetado y ejecución |
| Script de Node (`npm test`) | Pruebas automatizadas, regresión y carga básica |
| Postman | Pruebas manuales en la Unidad III (`postman_collection.json`) |

### Publicación
El entorno de entrega es Docker local: contenedor `multiverso`, puerto 3000, `http://localhost:3000`. Para volver a la versión anterior: `docker rm -f multiverso` y ejecutar `docker run` con la etiqueta `v1.0`.

### Resultados obtenidos (09/12/2026)
| Versión | Pruebas | Errores en carga | Promedio | p95 | Máximo |
|---|---|---|---|---|---|
| v1.0 | 20/20 | 0 de 200 | 15.6 ms | 29.6 ms | 47.0 ms |
| v1.1 | 21/21 | 0 de 200 | 15.7 ms | 40.3 ms | 58.9 ms |