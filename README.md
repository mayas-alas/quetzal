<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

<img src="web/public/gnx.svg" alt="" width="56">

# GNX

Esta rama archiva el preview anterior: Debian en Wasm, Notas en CI y el
escritorio. La consola `gnx start debian --shell` está en estas fuentes y se
probó localmente; no forma parte de la prerelease enlazada abajo.

GNX abre un perfil Linux como sesión y entrega un enlace cuando responde el servicio. **El preview publicado** ejecuta `debian`: una sesión efímera ARM64 con página local y disponibilidad consultable con LangGraph. **En el código actual**, [CI en Linux](https://github.com/mayas-alas/quetzal/actions/runs/48916824327) también comprobó Memos con datos guardados y efímeros. `gnx start notas` todavía no está conectado. El [primer ciclo](docs/primer-ciclo.md) separa lo publicado, lo probado y lo pendiente.

El alcance de producto se mantiene en [**De la receta al enlace**](docs/alcance.html). Esta guía cubre el uso del PoC; también está disponible como [README visual](README.html). El primer ciclo reúne decisiones y pruebas para los siguientes perfiles.

## Probar el preview de GNX

Descarga `gnx-kernel.tgz`, `gnx-cli.tgz`, `debian.erofs`, `SHA256SUMS` y `BUILD.json` de la [prerelease del PoC](https://github.com/mayas-alas/quetzal/releases/tag/v0.2.0-261211-8ad63da). Sus [artefactos publicados](https://github.com/mayas-alas/quetzal/actions/runs/48844193085) son distintos de los de la prueba de Notas, que quedaron en Actions.

En una terminal de tu equipo, con Node 24.20 o posterior y `sha256sum` de GNU, comprueba que `BUILD.json`, los dos tarballs y `debian.erofs` muestran `OK`:

```sh
sha256sum --check --ignore-missing SHA256SUMS
npm install ./gnx-kernel.tgz ./gnx-cli.tgz
npx gnx perfiles
npx gnx plan debian
npx gnx guia debian
GNX_DISTRO_DIR="$PWD" npx gnx start debian
```

`plan` y `guia` consultan la receta. `start` imprime el enlace `127.0.0.1` después de verificarlo por HTTP; `Ctrl+C` termina la sesión. Si la versión instalada tiene una publicación con la imagen, puedes omitir `GNX_DISTRO_DIR`: el SDK descarga Debian de esa versión y verifica tamaño y SHA-256.

## Escritorio web y terminal

Abre el [escritorio GNX](https://ui.kernel.gnx/?wisp=wss%3A%2F%2Fui.kernel.gnx%2Fwisp%2F) en un navegador con WebAssembly JSPI. **Terminal** abre una shell del Linux invitado; ahí puedes ejecutar `uname -m`. La CLI `gnx` del ejemplo anterior corre en Node, en una terminal del equipo. El parámetro `wisp` configura la red del invitado; el escritorio todavía no expone `gnx start notas`.

Para servir el escritorio localmente, descarga `gnx-desktop.tar.gz` de la misma prerelease, verifica su SHA-256, extráelo y ejecuta `node server/index.mjs` desde ese directorio.

## SDK

El SDK GNX abre la sesión y LangGraph consulta su disponibilidad. Para manejar directamente la consola, los discos o el ciclo de la VM, usa el [SDK de máquina](js/node.ts) del paquete `@mayas-alas/gnx-kernel`.

```js
import { createGnx } from "@mayas-alas/gnx/runtime";
import { createAvailabilityGraph } from "@mayas-alas/gnx/graph";

const gnx = createGnx({ distroDir: process.cwd() });
const session = await gnx.start("debian");
try {
  const graph = createAvailabilityGraph(gnx);
  const { output } = await graph.invoke({ profile: session.profile, session: session.id });
  console.log(output.availability, output.url);
  // Usa el enlace antes de cerrar la sesión.
} finally {
  await session.stop();
}
```

## Fuentes y procedencia

- **Config first:** [`cli/profiles.json`](cli/profiles.json) declara las recetas. [`guest/base`](guest/base) contiene el arranque común y [`guest/distro/debian/rootfs`](guest/distro/debian/rootfs) refleja las rutas instaladas en el invitado.
- **Build:** [GNX ingest](.github/workflows/release.yml) compila en Linux desde un checkout, prueba los paquetes instalados y registra la revisión en `BUILD.json`.

La [CLI propia](cli/LICENSE) no ofrece una licencia pública en esta versión. El código reutilizado y las dependencias mantienen sus avisos y licencias, documentados en [THIRD-PARTY.md](THIRD-PARTY.md).
