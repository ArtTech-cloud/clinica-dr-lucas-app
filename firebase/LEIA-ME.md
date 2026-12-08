# Firebase da clínica: configuração para produção

O app guarda os dados no Firebase (Google Cloud), com a região em São Paulo. O Firebase cuida do login, da sincronização entre o iPad e o iPhone, das fotos e do backup. A cobrança é feita em reais.

## 1. Criar o projeto (uma vez só)

1. Entre em https://console.firebase.google.com com a conta Google **da clínica ou do Dr. Lucas**. Pela LGPD, ele é o controlador dos dados. Depois inclua o e-mail do Arthur como membro, em Configurações do projeto e depois Usuários e permissões.
2. Crie o projeto, por exemplo `clinica-dr-lucas`, com o Google Analytics desligado.
3. Mude para o plano **Blaze** e crie a conta de faturamento em reais, com cartão de crédito Elo, boleto ou Pix. Em seguida, no Google Cloud, abra Faturamento, depois Orçamentos e alertas, e crie um alerta de R$ 30.
4. Em **Firestore Database**, clique em Criar banco, escolha o local `southamerica-east1 (São Paulo)` e o modo produção.
5. Em **Storage**, clique em Começar e escolha o local `southamerica-east1`.
6. Em **Authentication**:
   - Ative o método **E-mail/senha**.
   - Em Users, clique em Adicionar usuário e informe o e-mail do Dr. Lucas com uma senha provisória. Ele troca essa senha pelo botão "Esqueci minha senha" do app.
   - Em Configurações, depois em Ações do usuário, **desmarque "Ativar a criação (inscrição)"**, para ninguém criar conta pelo app.
   - Em Configurações, depois em Domínios autorizados, inclua `arttech-cloud.github.io`.
   - Em Modelos, depois em Redefinição de senha, escolha o idioma português.

## 2. Regras de acesso

1. Copie o **UID** do Dr. Lucas, que aparece em Authentication > Users.
2. Em `firebase/firestore.rules` e em `firebase/storage.rules`, troque `UID_DO_DR_LUCAS` pelo UID copiado.
3. Cole o conteúdo de `firestore.rules` em Firestore Database > Regras e clique em Publicar. Faça o mesmo com `storage.rules` em Storage > Regras.

Com essas regras, só a conta dele lê e grava. Nenhum registro e nenhuma foto podem ser apagados.

## 3. Ligar o app ao projeto

1. Em Configurações do projeto, depois em Seus apps, adicione um app **Web** (o ícone `</>`). Não é preciso ativar o Hosting.
2. Copie o objeto `firebaseConfig` e cole no lugar do `null` em `src/lib/firebase-config.ts` (`PROJECT_CONFIG`).
3. Publique com `.\publish.ps1 -Producao`.

## 4. Backup diário

O Firestore faz o backup sozinho depois de configurado. Abra o Cloud Shell, que é o ícone `>_` no topo de https://console.cloud.google.com, com o projeto selecionado, e rode:

```
gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14w
```

Isso guarda um backup por dia durante 14 semanas. Para conferir: `gcloud firestore backups list`.

As fotos já ficam protegidas, porque as regras não deixam apagar e o Storage guarda por 7 dias qualquer arquivo excluído (exclusão reversível). Além disso, o próprio Dr. Lucas pode baixar uma cópia dos dados pelo app, em "Exportar cópia dos dados".

## 5. Testar sem a nuvem (para desenvolvimento)

Com o Java instalado:

```
npx firebase-tools emulators:start --project demo-clinica
```

Em outro terminal:

```
$env:VITE_APP_MODE='producao'; $env:VITE_FIREBASE_EMULATOR='1'
$env:VITE_FIREBASE_CONFIG='{"apiKey":"fake","authDomain":"demo-clinica.firebaseapp.com","projectId":"demo-clinica","storageBucket":"demo-clinica.appspot.com","appId":"1:1:web:1"}'
pnpm dev
```
