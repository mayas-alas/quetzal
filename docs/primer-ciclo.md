<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

# Primer ciclo: decisiones y aceptación

[De la receta al enlace](alcance.html) fija el alcance y el contrato de GNX. El [README](../README.md) y su [edición visual](../README.html) muestran cómo usar el PoC. Aquí quedan las decisiones de ingeniería que permiten pasar de ese PoC a Notas, Cómputo y el selector del escritorio.

## Seguimiento de la entrega

- **Entrega:** preview del PoC, no MVP cerrado, disponible en [GitHub Releases](https://github.com/mayas-alas/quetzal/releases). La [corrida 46064988630](https://github.com/mayas-alas/quetzal/actions/runs/46064988630) terminó con éxito y publicó la prerelease.
- **Evidencia verificable:** el PoC ya comprobó Debian ARM64 efímero, el enlace local y la disponibilidad con LangGraph. La [prueba del paquete instalado](../cli/test/ingest.mjs) define las comprobaciones de ARM64, HTTP, LangGraph y cierre; Actions conserva sus resultados, mientras `BUILD.json` y `SHA256SUMS` identifican y verifican los artefactos de cada prerelease. Notas y su persistencia, el selector y Cómputo siguen pendientes.
- **Prioridad: Notas/Memos.** Validar primero en Node que una nota sobrevive al cierre de una sesión guardada y que una sesión efímera nueva empieza vacía. Después repetir la aceptación en navegador.

## Decisión: integrar upstream por el camino de Notas

**Corte revisado el 11 de diciembre de 2026:** GNX `main` (`8ad63da`) y
unkernel `main` (`60e46a0`) tienen 9 y 200 commits exclusivos, respectivamente,
desde la [base común `96e4bd7`](https://github.com/pithings/unkernel/commit/96e4bd7ebb54b93ad5ec68feab4eda94b3073927).
La [comparación de upstream](https://github.com/pithings/unkernel/compare/96e4bd7...60e46a0)
toca 827 archivos; 38 también cambiaron en GNX, entre ellos el flujo de
publicación, el build de Debian y las entradas del SDK.

| Prioridad | Evidencia en upstream | Decisión para GNX |
| --- | --- | --- |
| **1. Base para Notas** | [Linux 7.3.8](https://github.com/pithings/unkernel/pull/240), [puente IPv4 para Docker en Debian](https://github.com/pithings/unkernel/pull/59) y [cgroups de CPU, memoria y cpuset en SMP](https://github.com/pithings/unkernel/commit/708a18ef58a531b47644c05f31197b34e482e16a), habilitados para k3s. | Probar esta base en una rama de integración con Debian ARM64 de GNX. El [Debian upstream usa `kw-init`](https://github.com/pithings/unkernel/blob/60e46a0/.agents/kernel/guest.md); Docker y k3s son evidencia de capacidades del kernel, pero systemd como PID 1, Podman y Quadlet siguen por validar en nuestra imagen. |
| **2. Disco y ciclo de sesión** | Correcciones de [transferencias parciales de disco](https://github.com/pithings/unkernel/pull/90), [rangos HTTP para imágenes](https://github.com/pithings/unkernel/pull/88) y [liberación de la VM tras el cierre](https://github.com/pithings/unkernel/pull/141). [OPFS](https://github.com/pithings/unkernel/commit/d8e442a641ebfcdb49eb6ff5040d07a752cc3f5b) añade un backend de disco en el worker, con migración de una sola vía desde IndexedDB para la página upstream. | Validar primero disco en archivo en Node e IndexedDB en navegador. Evaluar OPFS por separado cuando haya una necesidad medida. |
| **3. Después de Notas** | Cambios en JIT ARM64 y SMP; mejoras de [Wayland](https://github.com/pithings/unkernel/pull/258), terminal y escritorio; nuevos dispositivos y apps. | Medir el motor con cargas de GNX antes de priorizar optimizaciones. Evaluar wland al retomar el selector. Cómputo conserva su validación propia en el nodo Debian amd64. |

**Integración:** evitar un merge completo en `main`. Probar SDK, emulador y
bundle del mismo corte: la [ABI kernel–emulador](https://github.com/pithings/unkernel/blob/60e46a0/include/kw_emu.h)
pasa de 4 a 7 y el [SDK requiere Node 24.20 o posterior](https://github.com/pithings/unkernel/pull/324).
Conservar en GNX el contrato perfil–sesión–enlace, la consulta de LangGraph y la
publicación con `BUILD.json` y `SHA256SUMS`. El build y las pruebas del
candidato pasaron en la rama de integración.

## Puerta del PoC: Debian por enlace local

El corte se acredita con la [prueba del paquete instalado](../cli/test/ingest.mjs): abrir `debian`, confirmar ARM64 y la página servida por el invitado, consultar `ready` con LangGraph y comprobar que el enlace deja de responder al cerrar. Los artefactos se generan desde el mismo checkout y llevan revisión y checksums. La prueba del paquete se distingue del compilado del kernel o de una consulta del catálogo sin sesión.

**Base de GNX comprobada el 11 de diciembre de 2026:** se descargaron los
paquetes y `debian.erofs` de la [prerelease de `8ad63da`](https://github.com/mayas-alas/quetzal/releases/tag/v0.2.0-261211-8ad63da)
y se verificaron SHA-256 y revisión de `BUILD.json`. La prueba del paquete
instalado pasó localmente en Windows con Node 24.19.0 y
`--experimental-wasm-jspi`: respondió la página de Debian `aarch64`,
LangGraph devolvió `ready` y al cerrar desaparecieron la sesión y el enlace.
La [corrida Linux de esa misma revisión](https://github.com/mayas-alas/quetzal/actions/runs/48844193085)
también completó la prueba y la publicación.

Repetir esta puerta con los paquetes de la rama de integración antes de
cambiar el init para Notas o incorporar el motor a `main`. El candidato
requiere su propio build en Linux y la misma prueba sobre los paquetes
instalados. Para verificar desde CI, ejecutar
[GNX ingest](../.github/workflows/release.yml) seleccionando la rama y dejando
`release: false`: la prueba y sus paquetes quedan en la corrida como artefacto
`gnx-ingest`. La publicación de una prerelease requiere `main` y `release: true`.

## Próximo corte: Notas en el dispositivo

| Orden | Qué debe quedar comprobado |
| --- | --- |
| **1. Invitado** | Debian 13 ARM64 de solo lectura con kernel SMP: systemd llega a su objetivo de arranque como PID 1 y el SDK conserva el canal de procesos y HTTP. Comprobar, en orden, cgroup v2, almacenamiento de Podman y arranque por [Quadlet](https://docs.podman.io/en/latest/markdown/podman-systemd.unit.5.html). Fijar por digest la imagen OCI de [Memos](https://github.com/usememos/memos) y montar su volumen en `/var/opt/memos`. |
| **2. Node** | Abrir Memos por loopback, iniciar sesión y crear una nota. Cerrar la VM guardada, abrir otra sesión con el mismo disco y recuperar la nota. Repetir creación y cierre en modo efímero; la siguiente sesión efímera debe estar vacía. |
| **3. Navegador** | Abrir Memos desde HTTPS con JSPI, en un origen de vista aislado. Verificar rutas, recursos, cookies e inicio de sesión y repetir la aceptación guardada/efímera con IndexedDB. El [relay actual](../cli/runtime.js) solo sirve `GET /`; el corte necesita cubrir el flujo HTTP real de Memos. |

Disco por sesión guardada, en archivo para Node y en IndexedDB para navegador.
Admitir un solo escritor y hacer visibles los fallos de cuota o sincronización.
`start` usa la receta elegida, `status` observa sin arrancar y `stop` conserva
los datos solo en modo guardado. El enlace de receta versionada identifica
qué abrir; la persona decide el modo de datos.

**Registro de cada intento:** revisión y artefactos, versión de Node o
navegador, número de CPU, digest OCI, paso alcanzado y evidencia del resultado.
Si una prueba falla, registrar el primer paso que falló (PID 1, cgroups,
almacenamiento, Quadlet, HTTP o persistencia); ese paso pasa a ser la prioridad.

### Verificación de integración en Node

El [candidato `bd10b39`](https://github.com/mayas-alas/quetzal/commit/bd10b39aee41283adccca299a3616f38ce1ec4f2)
pasó la prueba del paquete instalado en Node 26.15.0 con el bundle publicado
de unkernel `8c60aa6` y el Debian del PoC GNX. La
[corrida Linux sin publicación](https://github.com/mayas-alas/quetzal/actions/runs/48915848579)
compiló desde fuentes, pasó la prueba con sus propios paquetes y subió los
artefactos a Actions.

En una prueba separada con el SDK del candidato, el bundle y el Debian
publicados de unkernel `8c60aa6`, se verificaron systemd como PID 1,
`multi-user.target`, dos CPU, cgroup v2 y el generador Quadlet. Podman necesitó
el almacenamiento de contenedores en el ext4 de `/data`, porque en el overlay
de la raíz no pudo abrir `/var/lib/containers/storage/overlay`. Con Memos
26.11.3 (`arm64`, digest fijado en la prueba), el enlace de loopback permitió iniciar
sesión, recuperar la misma nota al abrir otra VM con el disco guardado y
confirmar una lista vacía tras reabrir con un volumen en tmpfs. El tmpfs
cubre los datos de Memos; el disco de preparación conserva los paquetes y
la imagen OCI en ambos casos.

La prueba automatizada también terminó con código 0 en Windows, con
Node 26.15.0, el SDK candidato empaquetado con ese mismo bundle y la
imagen Debian GNX `8ad63da` en solo lectura. Confirmó systemd 257.13,
Podman 5.4.2 y las dos reaperturas. La
[corrida Linux con `notes: true`](https://github.com/mayas-alas/quetzal/actions/runs/48916824327)
también pasó: con Node 26.13.1, el bundle y la imagen generados desde el
candidato, recuperó la nota guardada y la siguiente sesión efímera empezó
vacía. Esta corrida no publicó una prerelease.

Para reproducirlo, copiar [`notes-smoke.mjs`](../cli/test/notes-smoke.mjs) al
directorio donde esté instalado `@mayas-alas/gnx-kernel` y ejecutar
`node notes-smoke.mjs /ruta/a/debian.erofs`, o ejecutar GNX ingest con
`notes: true` y `release: false`. La prueba instala paquetes de
Debian y descarga Memos en un disco temporal. Este ensayo valida el flujo
técnico en Node; quedan la imagen de Notas integrada en el perfil `notas`
y su aceptación en navegador.

## Cómputo: el servicio vive en el nodo

Preparar un nodo Debian amd64 con systemd, Podman, cgroup v2 y FUSE. La [imagen OCI](https://github.com/mayas-alas/tailnet-proxmox/blob/master/.github/workflows/build.yml) se consume por digest; [Distribution](https://github.com/distribution/distribution) puede servirla con ese mismo digest. El [Quadlet de referencia](https://github.com/mayas-alas/quetzalcoatl/blob/main/config/quadlet/gnx-core-compute.container) publica 8006 en loopback y mantiene `/var/lib/vz` y `/var/lib/pve-cluster` en el nodo.

**Aceptación:** comprobar `pveproxy` y `pvedaemon`, entrar con TLS verificado, consultar el inventario real y comprobar los datos tras reiniciar. Cerrar el cliente no detiene el nodo. La capacidad de crear VMs con KVM requiere prueba propia. [bootc](https://bootc-dev.github.io/bootc/) queda como opción para instalar, actualizar o revertir el sistema de una VM en Proxmox VE/KVM.

## Escritorio: selector y respuesta visual

Probar [GPUI Kit](https://github.com/longbridge/gpui-kit) para el selector de sesión: primer cuadro, foco, teclado, accesibilidad y acción **Abrir**. Las aplicaciones HTTP se abren en el navegador; para ventanas Linux se conserva [wland](https://github.com/pithings/wland).

**Objetivo:** abrir una ventana Wayland junto a Notas y arrastrarla y redimensionarla durante 30 s a 1280×720 en pantalla de al menos 120 Hz. Medir ≥60 cuadros distintos presentados en cada segundo y publicar el p95 de tiempo de cuadro, navegador, GPU y backend. Registrar también el tiempo hasta una respuesta útil, tamaño transferido y pico de memoria en frío y con caché.

## Rust: alternativa evaluable

El PoC usa el SDK JavaScript y Debian descritos en el alcance. Un host en Rust se evaluaría si existe una necesidad concreta, como ejecutar sin JSPI. La comparación debe demostrar las capacidades que GNX usa: arrancar Debian, controlar procesos, alcanzar el servicio por enlace y retirar el enlace al cerrar. El perfil, la sesión y la consulta desde LangGraph siguen siendo el contrato de GNX.

## Fuentes de la edición editorial

En [De la receta al enlace](alcance.html), la comparación se limita al motor y a dos ramas públicas con decisiones arquitectónicas distintas:

- [unkernel: SDK de máquina](https://github.com/pithings/unkernel/blob/96e4bd7ebb54b93ad5ec68feab4eda94b3073927/README.md), base de la adaptación de GNX.
- [Akuma PoC](https://github.com/netoneko/unkernel/blob/2d24bf4e352e1d9f12246e29e96ce52c257d94f9/poc/akuma/README.md), otro kernel sobre kwemu.
- [Fork Wasmer: implementación y límites](https://github.com/jymchng/unkernel/blob/ab9d8150dc874e13a811deedf6f0cd2406892ec5/docs/architecture/native-runtime.md#11-implementation-status-as-built), un host nativo Rust para el kernel Linux.

La dirección visual del ciclo es *full editorial* de [Diagram Design](https://github.com/cathrynlavery/diagram-design), con la paleta y tipografía ya fijadas en [De la receta al enlace](alcance.html), procedentes de [Quetzalcoatl](https://github.com/mayas-alas/quetzalcoatl/blob/main/config/web/index.html). Esa edición es la referencia: no se rediseña ni se copia. El estado de la validación se consulta en [GNX ingest](https://github.com/mayas-alas/quetzal/actions/workflows/release.yml).
