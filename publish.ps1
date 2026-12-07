# Publica a versao de demonstracao no GitHub Pages (branch gh-pages).
# Uso: .\publish.ps1 -Key senha-de-acesso
# A senha e gravada apenas no arquivo publicado; o codigo-fonte nao a contem.
param(
  [Parameter(Mandatory = $true)][string]$Key
)

$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = 'https://github.com/ArtTech-cloud/clinica-dr-lucas-app.git'
$site = 'https://arttech-cloud.github.io/clinica-dr-lucas-app/'

Set-Location $app
$env:VITE_DEMO_KEY = $Key
pnpm build
if ($LASTEXITCODE -ne 0) { throw 'Build falhou.' }

# O conteudo de dist vira a raiz da branch gh-pages, em uma pasta temporaria.
$tmp = Join-Path ([IO.Path]::GetTempPath()) 'clinica-dr-lucas-gh-pages'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null
Copy-Item -Path (Join-Path $app 'dist\*') -Destination $tmp -Recurse
New-Item -ItemType File -Path (Join-Path $tmp '.nojekyll') | Out-Null

git -C $tmp init -q -b gh-pages
git -C $tmp add -A
git -C $tmp commit -q -m ('Publicacao do app em ' + (Get-Date -Format 'yyyy-MM-dd HH:mm'))
git -C $tmp push -f $repo gh-pages
if ($LASTEXITCODE -ne 0) { throw 'Envio da branch gh-pages falhou.' }

Write-Host 'Publicado. O endereco leva cerca de um minuto para atualizar:'
Write-Host $site
