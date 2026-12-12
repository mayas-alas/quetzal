<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

# GNX · Clúster PVE

El MVP de Quetzal levanta un laboratorio PVE de dos nodos con la imagen
`tailnet-proxmox`. La CLI usa `pvecm create` y `pvecm add`. La aceptación
requiere que **ambos nodos** reporten `pve-a` y `pve-b` en línea y quorum,
sin forzar votos ni desactivar la comprobación del certificado de unión.

El [preview anterior](https://github.com/mayas-alas/quetzal/tree/legacy-gnx-preview)
conserva Debian en Wasm, `--shell`, Memos y el escritorio. El primer corte
de este MVP solo cubre el laboratorio Linux local. Kubernetes, pestañas,
PVE en el navegador, invitados QEMU/LXC, HA y adopción de nodos existentes
quedan fuera.

La [imagen publicada](https://github.com/mayas-alas/tailnet-proxmox/pkgs/container/tailnet-proxmox)
se usa por digest. Su CI acredita un nodo y KVM; el quorum de dos nodos
se prueba por separado aquí.

## Uso del laboratorio

En Linux **x86-64**, con Node 24 o posterior, Docker Engine, Compose v2
y `/dev/fuse` disponible:

```sh
node cli/gnx.mjs cluster up
node cli/gnx.mjs cluster status
node cli/gnx.mjs cluster stop
```

`up` administra el proyecto Compose dedicado `gnx-pve-lab`. Usa dos
contenedores privilegiados en una red interna (`172.28.253.0/24`) y
volúmenes separados para la base de datos de PVE. No publica el panel
ni adopta nodos externos. KVM no es necesario para comprobar la membresía:
este flujo no arranca invitados. `stop` conserva los contenedores y
volúmenes; `up` vuelve a comprobar su estado al iniciar.

## Comprobaciones

`node --test` comprueba la lectura de estado y la espera hasta que haya
quorum. El workflow **PVE lab** levanta la imagen real, consulta la
membresía desde ambos nodos y elimina solo su laboratorio efímero.

La espera acotada se adaptó de [Tabernetes](third_party/tabernetes/wait.mjs)
y conserva su [licencia MIT](third_party/tabernetes/LICENSE). Las
operaciones de membresía siguen siendo las de
[`pvecm`](https://pve.proxmox.com/pve-docs/pvecm.1.html).
