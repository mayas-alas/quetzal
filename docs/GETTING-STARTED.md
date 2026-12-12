# Getting Started · GNX Preview

Abre Debian ARM64 desde los paquetes publicados, comprueba la página que sirve el invitado y cierra la sesión. Luego puedes probar el escritorio web de GNX con los mismos artefactos de la prerelease.

**Versión de referencia** · [v0.2.0-261211-8ad63da](https://github.com/mayas-alas/quetzal/releases/tag/v0.2.0-261211-8ad63da)

**Revisión** · `8ad63da31772913f3de818bf1bd26b5414a35b30`

## Antes de empezar

- Usa [Node.js 26.13.1](https://nodejs.org/en/blog/release/v26.13.1/) con `npm`. En Windows puedes usar el ZIP portátil y agregar su carpeta al `PATH` de esa terminal. Las pruebas locales de GNX se hicieron con permisos estándar.
- Ten a mano `curl` y `tar`. Si usas `gh`, inicia sesión con `gh auth login`. También puedes bajar los archivos de la página de la prerelease.
- Para el escritorio, usa un navegador con WebAssembly JSPI. La comprobación de Node y la del navegador son independientes.

Comprueba JSPI en la misma shell que usará GNX. Debe imprimir la versión de Node y dos veces `function`.

```text
node -p "process.version + ' ' + typeof WebAssembly.Suspending + ' ' + typeof WebAssembly.promising"
npm --version
```

## Descargar y verificar

Para la CLI necesitas `gnx-cli.tgz`, `gnx-kernel.tgz`, `debian.erofs`, `SHA256SUMS` y `BUILD.json`. Si los descargas desde el navegador, reúne los cinco en una sola carpeta vacía y ejecuta ahí la verificación de tu plataforma. Sigue después de comprobar los cuatro SHA-256 y la revisión.

### Windows · PowerShell

```powershell
$gnxTag = 'v0.2.0-261211-8ad63da'
$gnxRepo = 'github.com/mayas-alas/quetzal'
$gnxDir = New-Item -ItemType Directory -Path (
    Join-Path $env:TEMP ('gnx-preview-' + [guid]::NewGuid())
)
Set-Location -LiteralPath $gnxDir.FullName

gh release download $gnxTag -R $gnxRepo --pattern BUILD.json --pattern SHA256SUMS --pattern gnx-cli.tgz --pattern gnx-kernel.tgz --pattern debian.erofs
if ($LASTEXITCODE -ne 0) { throw 'Falló la descarga de GNX' }
```

```powershell
function Confirm-GnxAsset([string]$Name) {
    $pattern = '^([0-9a-f]{64})  ' + [regex]::Escape($Name) + '$'
    $entries = @(Get-Content -LiteralPath './SHA256SUMS' |
        Where-Object { $_ -match $pattern })
    if ($entries.Count -ne 1) { throw "Falta una entrada única para $Name" }
    $expected = $entries[0].Substring(0, 64)
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $Name -ErrorAction Stop).Hash
    if ($actual -ine $expected) { throw "SHA-256 incorrecto para $Name" }
    "OK $Name"
}

'BUILD.json', 'gnx-cli.tgz', 'gnx-kernel.tgz', 'debian.erofs' |
    ForEach-Object { Confirm-GnxAsset $_ }

$gnxBuild = Get-Content -LiteralPath './BUILD.json' -Raw | ConvertFrom-Json
if ($gnxBuild.revision -ne '8ad63da31772913f3de818bf1bd26b5414a35b30') {
    throw 'La revisión de BUILD.json no coincide con la prerelease'
}
$gnxBuild
```

### Linux o WSL · Bash

En WSL abre una distribución Linux y usa el Node instalado dentro de esa distribución. Crea la carpeta de trabajo en el sistema de archivos de Linux.

```bash
gnx_tag=v0.2.0-261211-8ad63da
gnx_repo=github.com/mayas-alas/quetzal
gnx_dir=$(mktemp -d)
cd "$gnx_dir"

gh release download "$gnx_tag" -R "$gnx_repo" \
  --pattern BUILD.json --pattern SHA256SUMS \
  --pattern gnx-cli.tgz --pattern gnx-kernel.tgz --pattern debian.erofs
```

```bash
(
  set -eu
  for gnx_asset in BUILD.json gnx-cli.tgz gnx-kernel.tgz debian.erofs; do
    test -s "$gnx_asset" || { echo "Falta $gnx_asset" >&2; exit 1; }
  done
  sha256sum --check --ignore-missing SHA256SUMS
  node -e "const b = require('./BUILD.json'); if (b.revision !== '8ad63da31772913f3de818bf1bd26b5414a35b30') throw Error('Revisión inesperada'); console.log(b)"
)
```

## Abrir y cerrar Debian

Desde la carpeta verificada, instala ambos tarballs. `perfiles` muestra `debian`, `notas` y `compute`. `plan debian` y `guia debian` describen la receta. En esta prerelease, `debian` es el perfil que se abre con `start`.

### Windows · PowerShell

```powershell
npm install ./gnx-kernel.tgz ./gnx-cli.tgz
if ($LASTEXITCODE -ne 0) { throw 'Falló la instalación de GNX' }
$gnxCli = './node_modules/@mayas-alas/gnx/gnx.js'
node $gnxCli perfiles
node $gnxCli plan debian
node $gnxCli guia debian
$env:GNX_DISTRO_DIR = $PWD.Path
node $gnxCli start debian
```

### Linux o WSL · Bash

```bash
npm install ./gnx-kernel.tgz ./gnx-cli.tgz &&
  ./node_modules/.bin/gnx perfiles &&
  ./node_modules/.bin/gnx plan debian &&
  ./node_modules/.bin/gnx guia debian &&
  GNX_DISTRO_DIR="$PWD" ./node_modules/.bin/gnx start debian
```

GNX imprime una URL `http://127.0.0.1:<puerto>/` cuando la comprobación de disponibilidad mediante LangGraph devuelve `ready`. Mantén abierta esa terminal. En una segunda terminal del mismo entorno, copia únicamente la URL que imprimió GNX.

```powershell
$gnxUrl = Read-Host 'Pega la URL local de GNX'
curl.exe --noproxy '*' -i --max-time 5 $gnxUrl
```

```bash
read -r -p 'Pega la URL local de GNX: ' gnx_url
curl --noproxy '*' -i --max-time 5 "$gnx_url"
```

**Comprobación de salida.** La respuesta debe ser HTTP `200` e incluir `gnx-debian-ready`. Pulsa `Ctrl+C` en la terminal de GNX y vuelve a ejecutar el `curl` en la segunda. El enlace debe dejar de responder.

## Probar el escritorio web

La **Terminal** del [escritorio GNX](https://ui.kernel.gnx/?wisp=wss%3A%2F%2Fui.kernel.gnx%2Fwisp%2F) es una shell Linux dentro del invitado. Los comandos `gnx` de esta guía corren en Node en el equipo. `wisp` selecciona el relay de red del invitado.

Para servir el escritorio localmente, agrega `gnx-desktop.tar.gz` de [la misma prerelease](https://github.com/mayas-alas/quetzal/releases/tag/v0.2.0-261211-8ad63da). Verifica su SHA-256 antes de extraerlo. Si descargaste el archivo en el navegador, colócalo en la misma carpeta y empieza en la verificación.

### Windows · PowerShell

```powershell
gh release download v0.2.0-261211-8ad63da -R github.com/mayas-alas/quetzal --pattern gnx-desktop.tar.gz
if ($LASTEXITCODE -ne 0) { throw 'Falló la descarga del escritorio' }
```

```powershell
Confirm-GnxAsset 'gnx-desktop.tar.gz'
New-Item -ItemType Directory -Path './desktop' -ErrorAction Stop | Out-Null
tar.exe -xzf ./gnx-desktop.tar.gz -C ./desktop
if ($LASTEXITCODE -ne 0) { throw 'Falló la extracción del escritorio' }
Set-Location './desktop'
$env:NITRO_HOST = '127.0.0.1'
$env:NITRO_PORT = '31380'
node ./server/index.mjs
```

### Linux o WSL · Bash

```bash
gh release download v0.2.0-261211-8ad63da -R github.com/mayas-alas/quetzal \
  --pattern gnx-desktop.tar.gz
```

```bash
test -s gnx-desktop.tar.gz &&
  sha256sum --check --ignore-missing SHA256SUMS &&
  mkdir desktop &&
  tar -xzf gnx-desktop.tar.gz -C desktop &&
  (cd desktop && NITRO_HOST=127.0.0.1 NITRO_PORT=31380 node ./server/index.mjs)
```

Abre [el escritorio local](http://127.0.0.1:31380/) mientras corre el servidor. Espera a que termine el arranque, abre **Terminal** y ejecuta `uname -m`. Debe responder `aarch64`. Para comprobar el diagnóstico, abre [la simulación sin JSPI](http://127.0.0.1:31380/?simulate=nojspi). Debe aparecer **System → Errors** con el requisito de JSPI. Cierra las pestañas de prueba y detén el servidor con `Ctrl+C`.

## Si algo falla

- **Node indica falta de JSPI.** Revisa `node --version` en la shell donde arranca GNX. En este host, Node 26.13.1 funcionó directamente. Node 24.19.0 requirió que el proceso de Node recibiera `--experimental-wasm-jspi`.
- **Falta una imagen o falla su suma.** Comprueba que `GNX_DISTRO_DIR` apunte a la carpeta verificada y vuelve a descargar el archivo desde el tag de referencia si es necesario.
- **El escritorio indica que falta JSPI.** Abre la URL normal en un navegador que exponga `WebAssembly.Suspending` y `WebAssembly.promising`. La ruta de simulación reproduce el fallo a propósito.
- **El puerto del escritorio está ocupado.** Elige un puerto libre en `NITRO_PORT` y usa ese mismo puerto al abrir el navegador.

## Evidencia de la prerelease

- **Windows x64.** Se verificaron los SHA-256, la instalación, el arranque de Debian ARM64, la página por HTTP y el cierre del enlace.
- **Linux en CI.** Pasó la prueba de CLI y SDK instalados, disponibilidad mediante LangGraph y cierre. La repetición en WSL local queda pendiente de una distribución configurada.
- [Ejecución de GitHub Actions](https://github.com/mayas-alas/quetzal/actions/runs/48844193085) · [Prueba de ingesta](https://github.com/mayas-alas/quetzal/blob/8ad63da31772913f3de818bf1bd26b5414a35b30/cli/test/ingest.mjs) · [Avisos de terceros](https://github.com/mayas-alas/quetzal/blob/8ad63da31772913f3de818bf1bd26b5414a35b30/THIRD-PARTY.md)

**Notas:** [CI en Linux](https://github.com/mayas-alas/quetzal/actions/runs/48916824327) verificó Memos guardado y efímero por separado. Esta prerelease ofrece `gnx start debian`; `gnx start notas` todavía no está disponible.



Hazlo desde PowerShell en tu equipo, con Node 24.20 o posterior. La terminal del escritorio web está dentro del invitado y no trae la CLI gnx.

1. Abrir un Debian nuevo

Descarga los dos paquetes y la imagen de la prerelease de Debian:

mkdir gnx-debian

cd gnx-debian

gh release download v0.2.0-261211-8ad63da -R mayas-alas/quetzal \`

  -p gnx-kernel.tgz -p gnx-cli.tgz -p debian.erofs -p SHA256SUMS -p BUILD.json

npm.cmd install ./gnx-kernel.tgz ./gnx-cli.tgz

$env:GNX\_DISTRO\_DIR = $PWD.Path

npx.cmd gnx start debian

Abre la URL 127.0.0.1 que imprime GNX. Ctrl+C cierra la sesión. Cada start debian abre un invitado efímero nuevo reutilizando la imagen descargada.

2. Probar Notas tú mismo

gnx start notas todavía no está disponible. Puedes repetir la misma prueba automática que pasó en Linux con los artefactos de CI. Usa otra carpeta para no mezclar paquetes:

mkdir gnx-notas

cd gnx-notas

gh run download 48916824327 -R mayas-alas/quetzal -n gnx-ingest -D .

npm.cmd install ./gnx-kernel.tgz

curl.exe -fsSL [https://raw.githubusercontent.com/mayas-alas/quetzal/c5ac7cff50fb11556b9cf7182819540ceddb5946/cli/test/notes-smoke.mjs](https://raw.githubusercontent.com/mayas-alas/quetzal/c5ac7cff50fb11556b9cf7182819540ceddb5946/cli/test/notes-smoke.mjs) -o notes-smoke.mjs

node ./notes-smoke.mjs ./debian.erofs

Si gh te pide iniciar sesión, usa gh auth login. La prueba descarga Memos, escribe una nota y comprueba las dos reaperturas. Al final debe imprimir:

Memos: saved note recovered in a new VM

Memos: the new ephemeral session starts empty

Es una prueba automática: no deja Memos abierto para uso interactivo y elimina su disco de prueba al terminar.
