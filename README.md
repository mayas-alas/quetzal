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
