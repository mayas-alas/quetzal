<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

# AGENTS.md

Quetzal tiene un solo objetivo de MVP: dos nodos de `tailnet-proxmox` con
membresía y quorum verificados mediante las herramientas nativas de PVE.
La [rama de archivo](https://github.com/mayas-alas/quetzal/tree/legacy-gnx-preview)
conserva el producto anterior.

- Trabajar sobre el laboratorio de Compose dedicado. No adoptar nodos
  externos, forzar votos, ni eliminar volúmenes como parte de una prueba
  fuera del CI del laboratorio.
- La revisión de imagen está fijada por digest. No anunciar una
  clusterización comprobada hasta verificar quorum desde ambos nodos.
- Reutilizar código de Tabernetes solo si resuelve un paso del MVP.
  Conservar el aviso y la licencia de las partes adaptadas.
- Nuevos archivos: cabecera SPDX y copyright; GPL-2.0-or-later para GNX,
  MIT para el código adaptado de Tabernetes. Usar commits imperativos.
