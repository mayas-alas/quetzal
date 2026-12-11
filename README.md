<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

<img src="web/public/gnx.svg" alt="" width="56">

# GNX

GNX abre un perfil Linux como sesión y entrega un enlace cuando responde el servicio. **El PoC** es un preview, no un MVP cerrado: ya se comprobó `debian`, una sesión efímera ARM64 que sirve una página por un enlace local, y la consulta de su disponibilidad con LangGraph. `notas` y `compute` se pueden consultar en el catálogo, pero su ejecución, la persistencia de Notas y el selector de escritorio quedan pendientes en el [primer ciclo](docs/primer-ciclo.md).

El alcance de producto se mantiene en [**De la receta al enlace**](docs/alcance.html). Esta guía cubre el uso del PoC; también está disponible como [README visual](README.html). El primer ciclo reúne decisiones y pruebas para los siguientes perfiles.

## Probar el preview de GNX

Descarga `gnx-kernel.tgz`, `gnx-cli.tgz`, `debian.erofs`, `SHA256SUMS` y `BUILD.json` de una misma prerelease en [GitHub Releases](https://github.com/mayas-alas/quetzal/releases); una prerelease puede no aparecer como última versión estable. La [corrida 46064988630](https://github.com/mayas-alas/quetzal/actions/runs/46064988630) publicó el PoC. [GitHub Actions](https://github.com/mayas-alas/quetzal/actions/workflows/release.yml) conserva la validación; Releases es el canal de descarga.

En un directorio de proyecto, con Node 24 o posterior y `sha256sum` de GNU, comprueba que las tres entradas descargadas muestran `OK` y usa `BUILD.json` para identificar la revisión:

```sh
sha256sum --check --ignore-missing SHA256SUMS
npm install ./gnx-kernel.tgz ./gnx-cli.tgz
npx gnx perfiles
npx gnx plan debian
npx gnx guia debian
GNX_DISTRO_DIR="$PWD" npx gnx start debian
```

`plan` y `guia` consultan la receta. `start` imprime el enlace `127.0.0.1` después de verificarlo por HTTP; `Ctrl+C` termina la sesión. Si la versión instalada tiene una publicación con la imagen, puedes omitir `GNX_DISTRO_DIR`: el SDK descarga Debian de esa versión y verifica tamaño y SHA-256.

Para probar el escritorio, descarga `gnx-desktop.tar.gz` de la misma prerelease, verifica también su entrada en `SHA256SUMS`, extráelo y ejecuta `node server/index.mjs` desde ese directorio. El escritorio puede arrancar un invitado en un navegador compatible; su selector aún no usa el contrato de perfiles de Node.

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
