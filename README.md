# Ligum

Plataforma web y móvil para que equipos de fútbol amateur encuentren ligas, gestionen sus planteles y conecten con organizadores de competencias.

## Ver la aplicación

- Aplicación pública: https://ligum-d9cf40f8.base44.app
- Administración y despliegue: Base44
- Código fuente: repositorio privado en GitHub

## Producto

Ligum contempla dos experiencias separadas:

- **Equipos:** identidad del club, plantel interno, calendario, objetivos, herramientas y búsqueda de ligas.
- **Organizadores de liga:** perfil propio, administración de competencias, sedes, categorías, modalidades e inscripciones.

Las modalidades admitidas son Fútbol 7, Fútbol 11 y Futsal. Las categorías son Junior, Senior, Supersenior y Dorado.

## Estado actual

La interfaz responsive y los flujos de registro están publicados como versión inicial. El siguiente hito es conectar autenticación, perfiles y datos persistentes al backend de producción.

## Desarrollo local

```bash
npm install
npm run web
```

Para generar la versión web publicable:

```bash
npm run build
```

## Tecnología

- Expo SDK 57
- React Native y Expo Router
- TypeScript
- Base44 para publicación web
- GitHub para control de versiones y respaldo

