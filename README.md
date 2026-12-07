# Aplicação da clínica — Dr. Lucas Barbosa

App web progressiva (PWA) para iPad e iPhone: pacientes, prontuário com linha do tempo de fotos, agenda com retorno vinculado, lembretes e registro de pagamento.

## Situação atual

- **Design e funcionalidades em demonstração.** As telas usam dados fictícios guardados no próprio aparelho (localStorage). Nada é enviado para a internet.
- **Entrar:** no computador, qualquer e-mail e uma senha de pelo menos 4 caracteres. Na versão publicada, vale a senha combinada com o Dr. Lucas.
- **Ainda não feito:** conta real com senha, salvamento na nuvem, notificações no celular e instalação confirmada no iOS. A Fase 2 (API do WhatsApp, assinatura digital e estoque) não começou.

## Demonstração publicada

O app está publicado para o Dr. Lucas testar em `https://arttech-cloud.github.io/clinica-dr-lucas-app/`. A entrada exige a senha combinada com ele, porque ela é gravada nos arquivos publicados. Essa senha apenas impede o acesso de curiosos: não é um login de verdade.

Para publicar uma versão nova, rode na pasta `app`:

```powershell
.\publish.ps1 -Key senha-de-acesso
```

O script gera o build e envia o conteúdo de `dist/` para a branch `gh-pages` do repositório `ArtTech-cloud/clinica-dr-lucas-app`. O código-fonte fica na branch `main`. Documentos e fotos de pacientes nunca entram nesse repositório.

## Como rodar

Requisitos: Node 20 ou posterior e pnpm.

```powershell
cd plataforma-dr-lucas/app
pnpm install
pnpm dev
```

Abra o endereço mostrado no terminal (por padrão `http://localhost:5173`). Com `pnpm dev`, o servidor aceita acesso pela rede Wi-Fi, para testar no iPad e no celular.

Para gerar a versão final, que é um conjunto de arquivos estáticos em `dist/`:

```powershell
pnpm build
```

## Telas

| Rota | Tela |
|---|---|
| `/login` | Entrada com e-mail e senha |
| `/` | Painel de lembretes: amanhã, retornos em até 5 dias, saldos em aberto e aniversariantes |
| `/agenda` | Agenda da semana, com novo agendamento e situação de cada atendimento |
| `/pacientes` | Lista com busca e cadastro simplificado |
| `/pacientes/:id` | Prontuário: linha do tempo com fotos e mapas de aplicação, cadastro, anamnese e procedimentos |
| `/pacientes/:id/procedimento` | Registro do atendimento: procedimento em texto livre, produto e lote, mapa de aplicação, fotos, pagamento e retorno |
| `/pacientes/:id/comparar` | Comparação de antes e depois, para mostrar ao paciente |

As rotas usam `#` no endereço (por exemplo, `http://localhost:5173/#/agenda`).

## Estrutura

```
src/
  components/   elementos de interface (botões, formulários, painel lateral, ícones)
  screens/      telas do aplicativo
  lib/
    store.tsx     estado único e persistência local
    types.ts      modelo de dados
    selectors.ts  consultas (retornos, saldos, aniversariantes, linha do tempo)
    demo-data.ts  dados fictícios
  styles/       tokens da marca, base e componentes
public/         manifesto da PWA, ícones e logotipo
```

## Decisões técnicas

- React, TypeScript e Vite. O resultado do build é estático e pode ser hospedado em qualquer serviço de arquivos estáticos.
- A identidade visual usa as mesmas cores e a mesma fonte serifada do site institucional.
- Os dados passam por um único provedor (`src/lib/store.tsx`). A troca para a nuvem substitui apenas esse arquivo.
- As fotos enviadas são reduzidas para no máximo 1400 pixels e guardadas como JPEG.
- O pacote é pago por sessão: cada sessão registra o próprio valor, a forma de pagamento e a situação. O pacote pode reunir procedimentos diferentes (descrição livre), pode ser encerrado antes do fim e não tem prazo. O retoque, registrado a partir de um retorno, não conta como sessão.
- A regra das notificações fica em `src/lib/notifications.ts`: retorno avisado 5 dias antes (8h), resumo às 20h da véspera de cada dia com atendimento, aviso 2 horas antes de cada atendimento e aniversários no primeiro dia do mês e no dia (8h), com mensagem pronta para o WhatsApp. O Início mostra os próximos avisos; a entrega no celular (Web Push) depende do servidor na nuvem.
- A ilustração do mapa de aplicação é da OpenStax (licença CC BY 4.0), recortada e editada para retirar as legendas. O crédito aparece abaixo do mapa no app.

## Pendências

- Escolher o provedor de nuvem e conectar a conta de acesso.
- Substituir os campos provisórios da anamnese pelos do formulário impresso.
- Testar em um iPad e um iPhone reais, inclusive a instalação na Tela de Início, que exige HTTPS.
- Trocar o ícone provisório (monograma "LB") pelo ícone oficial.
