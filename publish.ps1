# Publica o app no GitHub Pages (branch gh-pages).
# Demonstracao (dados ficticios, senha simples):  .\publish.ps1 -Key senha-de-acesso
# Producao (login real e dados no Firebase):     .\publish.ps1 -Producao
# Na demonstracao, a senha e gravada apenas no arquivo publicado; o codigo-fonte nao a contem.
param(
  [string]$Key,
  [switch]$Producao
)

$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = 'https://github.com/ArtTech-cloud/clinica-dr-lucas-app.git'
$site = 'https://arttech-cloud.github.io/clinica-dr-lucas-app/'

Set-Location $app
Remove-Item Env:VITE_DEMO_KEY -ErrorAction SilentlyContinue
Remove-Item Env:VITE_APP_MODE -ErrorAction SilentlyContinue

if ($Producao) {
  # Sem a configuracao do Firebase, o app de producao guardaria os dados so no aparelho.
  $config = Get-Content (Join-Path $app 'src\lib\firebase-config.ts') -Raw
  if ($config -match 'PROJECT_CONFIG: FirebaseOptions \| null = null;') {
    throw 'Preencha a configuracao do Firebase em src\lib\firebase-config.ts antes de publicar em producao.'
  }
  $env:VITE_APP_MODE = 'producao'
} else {
  if (-not $Key) { throw 'Informe -Key senha-de-acesso para a demonstracao, ou -Producao.' }
  $env:VITE_DEMO_KEY = $Key
}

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
