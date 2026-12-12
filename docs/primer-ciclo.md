<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

# Primer ciclo: decisiones y aceptación

[De la receta al enlace](alcance.html) fija el alcance de GNX. El [README](../README.md) y su [edición visual](../README.html) muestran cómo abrir Debian. Aquí quedan las decisiones y pruebas para Debian y Notas en Node.

## Seguimiento de la entrega

- **Publicado:** el [preview Debian](https://github.com/mayas-alas/quetzal/releases/tag/v0.2.0-261211-8ad63da) abre Debian ARM64 efímero con un enlace local. La [prueba del paquete instalado](../cli/test/ingest.mjs) comprueba HTTP, LangGraph y cierre.
- **Integrado y verificado:** [GNX ingest en Linux](https://github.com/mayas-alas/quetzal/actions/runs/48916824327) repitió el PoC con el motor actualizado y comprobó Memos con datos guardados y efímeros. Los paquetes de esa corrida son artefactos de Actions.
- **Prioridad: CLI de Node.** Abrir la consola de Debian en la misma sesión que entrega el enlace y conectar la receta al perfil `notas`. La terminal del escritorio web pertenece a su propio invitado.

## Decisión: integrar upstream por el camino de Notas

**Corte revisado el 11 de diciembre de 2026:** GNX `main` (`8ad63da`) y
unkernel `main` (`60e46a0`) tienen 9 y 200 commits exclusivos, respectivamente,
desde la [base común `96e4bd7`](https://github.com/pithings/unkernel/commit/96e4bd7ebb54b93ad5ec68feab4eda94b3073927).
La [comparación de upstream](https://github.com/pithings/unkernel/compare/96e4bd7...60e46a0)
toca 827 archivos; 38 también cambiaron en GNX, entre ellos el flujo de
publicación, el build de Debian y las entradas del SDK.

| Prioridad | Evidencia en upstream | Decisión para GNX |
| --- | --- | --- |
| **1. Base para Notas** | [Linux 7.3.8](https://github.com/pithings/unkernel/pull/240) y [cgroups de CPU, memoria y cpuset en SMP](https://github.com/pithings/unkernel/commit/708a18ef58a531b47644c05f31197b34e482e16a). | CI verificó systemd como PID 1, Podman y Quadlet en Debian ARM64 de GNX. |
| **2. Disco y ciclo de sesión** | Correcciones de [transferencias parciales de disco](https://github.com/pithings/unkernel/pull/90), [rangos HTTP para imágenes](https://github.com/pithings/unkernel/pull/88) y [liberación de la VM tras el cierre](https://github.com/pithings/unkernel/pull/141). | CI verificó ambos modos de datos de Memos en Node. |

**Integración:** el motor probado entró en `main` con el [PR #2](https://github.com/mayas-alas/quetzal/pull/2).
El SDK, el emulador y el bundle se prueban juntos: el contrato
[kernel–emulador](../include/kw_emu.h) usa ABI 7 y el
[SDK requiere Node 24.20 o posterior](https://github.com/pithings/unkernel/pull/324).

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

Para volver a comprobar los paquetes instalados desde CI, ejecutar
[GNX ingest](../.github/workflows/release.yml) seleccionando la rama y dejando
`release: false`: la prueba y sus paquetes quedan en la corrida como artefacto
`gnx-ingest`. La publicación de una prerelease requiere `main` y `release: true`.

## Notas en Node

| Paso | Qué comprueba la prueba |
| --- | --- |
| **1. Invitado** | Debian 13 ARM64 de solo lectura con kernel SMP: systemd llega a su objetivo de arranque como PID 1 y el SDK conserva el canal de procesos y HTTP. Comprobar, en orden, cgroup v2, almacenamiento de Podman y arranque por [Quadlet](https://docs.podman.io/en/latest/markdown/podman-systemd.unit.5.html). Fijar por digest la imagen OCI de [Memos](https://github.com/usememos/memos) y montar su volumen en `/var/opt/memos`. |
| **2. Node** | Abrir Memos por loopback, iniciar sesión y crear una nota. Cerrar la VM guardada, abrir otra sesión con el mismo disco y recuperar la nota. Repetir creación y cierre en modo efímero; la siguiente sesión efímera debe estar vacía. |

Falta conectar `gnx start notas` al perfil y ofrecer la elección de datos
guardados o efímeros. El [relay de la CLI](../cli/runtime.js) sirve `GET /`
para el PoC Debian; la entrada de Notas necesita cubrir el HTTP real de Memos.

**Registro de cada intento:** revisión y artefactos, versión de Node,
número de CPU, digest OCI, paso alcanzado y evidencia del resultado.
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
técnico en Node; la receta aún no está conectada al comando de producto.

## Fuentes de la edición editorial

El [SDK de máquina de unkernel](https://github.com/pithings/unkernel/blob/96e4bd7ebb54b93ad5ec68feab4eda94b3073927/README.md) es la base de la adaptación de GNX.

La dirección visual del ciclo es *full editorial* de [Diagram Design](https://github.com/cathrynlavery/diagram-design), con la paleta y tipografía ya fijadas en [De la receta al enlace](alcance.html), procedentes de [Quetzalcoatl](https://github.com/mayas-alas/quetzalcoatl/blob/main/config/web/index.html). Esa edición es la referencia: no se rediseña ni se copia. El estado de la validación se consulta en [GNX ingest](https://github.com/mayas-alas/quetzal/actions/workflows/release.yml).
