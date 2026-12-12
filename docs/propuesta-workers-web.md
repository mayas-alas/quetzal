<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- Copyright (C) 2026 GNX contributors -->

# Propuesta de investigación: ejecutar trabajos de GNX en pestañas

**Estado:** propuesta para Quetzal; no describe una función disponible.
**Corte de fuentes externas:** 12 de diciembre de 2026.

## La decisión

Probar si una pestaña que se une de forma explícita puede ejecutar un trabajo
Linux ARM64 asignado por GNX, devolver un resultado y perderse sin perder el
trabajo. Ese comportamiento es el aporte de `tabernetes` que vale la pena
validar. La shell local de Debian y el servicio de Notas resuelven otros
problemas: acceso interactivo y persistencia de una sesión, respectivamente.

La primera prueba debe reutilizar un runtime que ya ejecute OCI en un
navegador. Mantener el paquete de Quetzal, su CLI de Node y la prueba de
persistencia de Notas como flujo local. La página de unión de la prueba es
una entrada específica para ofrecer capacidad; no requiere añadir una CLI a
la terminal web del escritorio.

## Qué ofrece cada referencia

| Proyecto | Unidad de ejecución y dueño | Qué aprovechar en GNX |
| --- | --- | --- |
| [`unkernel-docker`](https://github.com/luisdavim/unkernel-docker/blob/cc73ddb3abb197cc8b5c4d99b3e907465725d5f3/docker-vm.mjs) | Una **VM Debian persistente** en Node para Termux. Un daemon local administra disco ext4, Docker, shell y reenvío de puertos. También puede levantar k3s dentro de esa VM. | Para la experiencia local: hacer observable el arranque, comprobar el servicio antes de decir que está listo y cerrar limpiamente. Su API de Docker, montaje de todo el directorio personal y descubrimiento de puertos responden a otro caso de uso. |
| [`tabc`](https://github.com/fzakaria/tabc/blob/81a1835de9f5d58e736663572b154ddc107d25ba/docs/design.md) | Una **instancia Linux Wasm por contenedor**. Un supervisor en el host mantiene el ciclo de vida, el acceso a archivos OCI y la red. Chromium puede correr en segundo plano; `--link` permite que un navegador cargue el invitado. | Usarlo como ejecutor de referencia para una imagen `linux/arm64` por digest. Evitar empezar por un runtime OCI nuevo, compatibilidad con Docker/Compose o un segundo lector de capas. |
| [`tabernetes`](https://github.com/fzakaria/tabernetes/blob/778a61139e0da9aea42e2c20199d6dd487391bd9/docs/design.md) | Una **pestaña por Node**, un pod de un contenedor por pestaña en el alcance documentado. Un agente junto a k3s registra nodos, renueva sus leases y convierte los pods asignados en ejecuciones de `tabc`. | Adoptar su distinción de responsabilidades y comprobar el caso decisivo: cuando una pestaña desaparece, otro navegador ejecuta el trabajo y el plano de control conserva el resultado. |

### Qué ocurre realmente en `tabernetes`

1. La persona pulsa **Join**. La página mantiene un WebSocket con un agente
   en un servidor Linux; el agente registra un Node y su Lease. El
   [`RuntimeClass tab`](https://github.com/fzakaria/tabernetes/blob/778a61139e0da9aea42e2c20199d6dd487391bd9/deploy/manifests/runtimeclass.yaml)
   selecciona esos nodos y tolera su taint.
2. El scheduler asigna el pod. El agente prepara un namespace de red con
   una IP mediante CNI, ejecuta `tabc run --link` y envía la URL a la
   pestaña. La pestaña arranca el kernel Wasm y el proceso ARM64.
3. La pestaña aporta CPU y memoria al proceso. Los archivos de la imagen,
   el backend de red, los logs y los volúmenes viven en el servidor. Un
   `Service` alcanza la IP del namespace; el supervisor lleva el tráfico
   al proceso en la pestaña. Para HTTP, `Running` y `Ready` son distintos:
   con una `readinessProbe`, el agente espera una respuesta real.
4. Si la pestaña cierra o deja de responder, el agente retira el Node y
   sus pods. Para un `Deployment`, su controlador crea un pod de reemplazo
   y el scheduler puede asignarlo a otra pestaña. Esto es un **arranque
   nuevo**; el agente no migra el proceso ni su memoria.

El navegador que ejecuta la carga puede leer o modificar su memoria. La
prueba debe usar insumos públicos o sintéticos, sin secretos ni credenciales
del clúster en el invitado. El demo de referencia también limita la red del
pod desde el servidor. Kubernetes completo en el navegador queda fuera:
el soporte documentado no incluye `kubectl exec`, múltiples contenedores
por pod, init containers, ConfigMaps, Secrets ni UDP. La shell opcional
de la página es otro canal.

## Qué sabemos y qué no

- [CI de tabc](https://github.com/fzakaria/tabc/actions/runs/48355104447):
  pasó en Linux y Windows. El workflow incluye ejecución en Chromium y
  comprobaciones de salida, código de retorno, entrada y volumen. Su
  [build con kernel publicado](https://github.com/fzakaria/tabc/blob/81a1835de9f5d58e736663572b154ddc107d25ba/nix/e2e-published.nix)
  prueba también que se rechaza guardar una sesión sobre pipes que el
  kernel publicado no puede restaurar. Fijar SDK y bundle juntos.
- [CI de tabernetes](https://github.com/fzakaria/tabernetes/actions/runs/48355318270):
  pasó; el workflow comprueba el agente y el bundle de despliegue. No
  acredita por sí solo un clúster completo en teléfonos. Consulté el
  estado público del demo por HTTP sin unirme ni enviar un trabajo. Sus
  mediciones de 307 nodos fueron con Chromium sin interfaz y pods Alpine;
  no son una medida de capacidad o rendimiento para GNX.
- `unkernel-docker`: revisé el daemon y su preparación de VM, disco y
  red. El script `npm test` de esa revisión no ejecuta pruebas; no lo
  corrí en Termux. El árbol revisado tampoco contiene un archivo de
  licencia explícito para reutilizar su código.
- [CI de Quetzal](https://github.com/mayas-alas/quetzal/actions/runs/48916824327):
  acredita Debian por enlace y Memos guardado/efímero en Node. Todavía
  no acredita ejecución en pestañas remotas ni un scheduler.

## Primera prueba y criterio de cierre

**Primero, reproducir la referencia en un entorno privado:** un control
plane k3s existente, el agente y `tabc` de revisiones compatibles, dos
pestañas bajo nuestro control y un servicio HTTP ARM64 de prueba fijado
por digest. Usar un `Deployment` de una réplica con `RuntimeClass tab`,
una respuesta identificable y una comprobación HTTP de disponibilidad.
La segunda pestaña queda disponible para el reemplazo.

La prueba se da por terminada cuando la misma persona puede observar:

1. Las dos pestañas se unen; el servicio responde y los logs identifican
   qué pestaña produjo la respuesta.
2. Se cierra la pestaña que ejecuta el pod. El control plane retira su
   nodo, aparece un **pod nuevo** en la otra pestaña y el mismo `Service`
   vuelve a responder. Guardar los tiempos y eventos de ambos intentos.
3. Tras cerrar las dos pestañas, el plano de control ya no anuncia
   capacidad de navegador ni marca el servicio como disponible.

Hacer la prueba varias veces y registrar arranque frío, tiempo hasta
la primera respuesta y tiempo de recuperación. Se considera evidencia
del mecanismo, no una comparación de coste frente a Node hasta medir
la misma carga en ambos.

## Qué sería nuestro

Si la prueba funciona, una primera versión propia puede mantener `tabc`
como ejecutor y usar el contrato GNX para **declarar el trabajo, mostrar
qué pestaña lo ejecuta, consultar su resultado y cerrar la sesión**. El
control plane mantiene el estado de la ejecución; una caída de pestaña
nunca se presenta como éxito. El primer caso de uso debe ser
reintentable, por ejemplo generar una salida determinista a partir de
un insumo público. Memos permanece local.

Si `kubectl` y `RuntimeClass` son una necesidad del usuario, conservar
Kubernetes y adaptar la capa de GNX encima del agente. Si solo hace
falta asignar trabajos a pestañas conocidas, una cola pequeña con
asignación, vencimiento y reintento basta; Kubernetes no es requisito.
Elegir después de la prueba, sin mantener dos orquestadores.

Quedan fuera de esta propuesta el acceso público a workers, una API
Docker propia, mover servicios con datos privados al navegador y
reanudar una VM en otra pestaña desde memoria.
