# Como ligar a planilha ao site (passo a passo)

O site guarda os presentes escolhidos e os recados numa **planilha do Google**.
Isso é grátis e leva uns 15 minutos. Você só precisa de uma conta Google (Gmail).

> Enquanto isso não for feito, o site funciona em **modo demonstração**:
> o que alguém marca fica salvo só no navegador dessa pessoa e ninguém mais vê.

---

## 1. Criar a planilha

1. Entre em <https://sheets.google.com> com a sua conta Google.
2. Clique em **Em branco** (planilha nova).
3. Dê um nome lá em cima, por exemplo: **Lista da Eva**.

## 2. Colar o código

1. Na planilha, vá no menu **Extensões > Apps Script**. Abre uma nova aba com um editor de código.
2. Do lado esquerdo aparece um arquivo chamado `Código.gs` (ou `Code.gs`) com algumas linhas.
   **Apague tudo** o que estiver nele.
3. Abra o arquivo `apps-script/Code.gs` desta pasta, copie **todo** o conteúdo e cole no editor.
4. Clique no ícone de **disquete** (Salvar) ou aperte `Ctrl + S`.
5. Se quiser, dê um nome ao projeto lá em cima (ex.: "Lista da Eva").

> **E-mail de aviso:** logo no começo do código há a linha
> `var AVISAR_POR_EMAIL = true;`. Com `true`, você recebe um e-mail (na conta dona da
> planilha) a cada presente novo. Se não quiser, troque para `false` e salve.

## 3. Rodar a configuração (uma vez só)

1. Na barra de cima do editor tem uma caixinha com o nome de uma função. Escolha **configurar**.
2. Clique em **Executar** (▶).
3. Vai aparecer **"Autorização necessária"**. Clique em **Revisar permissões** e escolha a sua conta.
4. Vai aparecer um aviso assustador: **"O Google não verificou este app"**.
   Isso é normal: o "app" é o código que **você mesmo** acabou de colar, e o Google só
   verifica apps de empresas. Clique em **Avançado** (embaixo, à esquerda) e depois em
   **Acessar Lista da Eva (não seguro)**.
5. Clique em **Permitir**. As permissões pedidas são: mexer nas suas planilhas (para gravar
   os pedidos) e enviar e-mail como você (só para o aviso de presente novo, para você mesmo).
6. Embaixo aparece "Execução concluída". Volte na aba da planilha: agora existem as abas
   **Presentes**, **Pedidos** e **Mural**, e a aba Presentes já vem com a lista inicial.

Pode rodar `configurar` de novo sem medo: ela não duplica nada.

## 4. Publicar como "App da Web"

1. No editor do Apps Script, clique no botão azul **Implantar > Nova implantação**.
2. Clique na engrenagem ⚙️ ao lado de "Selecione o tipo" e escolha **App da Web**.
3. Preencha:
   - **Descrição:** qualquer coisa, ex.: "versão 1".
   - **Executar como:** **Eu** (o seu e-mail).
   - **Quem pode acessar:** **Qualquer pessoa**.
     (Precisa ser "Qualquer pessoa", senão os convidados não conseguem usar.
     Eles **não** veem a planilha; só conseguem ler a lista e mandar pedidos/recados.)
4. Clique em **Implantar**. Se pedir autorização de novo, repita o passo 3.4–3.5.
5. Vai aparecer a **URL do app da Web**, terminando em **`/exec`**. Clique em **Copiar**.

## 5. Colocar a URL no site

1. Abra o arquivo `js/config.js` do site.
2. Cole a URL entre as aspas de `apiUrl`, assim:

   ```js
   apiUrl: "https://script.google.com/macros/s/AKfy.....SUA-URL...../exec",
   ```

3. Salve e publique o site de novo.
4. Para testar: abra o site, a lista deve carregar normalmente. Você também pode colar a
   URL `/exec` direto no navegador: deve aparecer um texto começando com `{"ok":true,...`.

## 6. Mudei o código. Como atualizo sem mudar a URL?

Se você editar o `Code.gs` no Apps Script, o site **só** vê a mudança depois de publicar uma
nova versão:

1. **Implantar > Gerenciar implantações**.
2. Selecione a implantação que já existe e clique no **lápis** (Editar).
3. Em **Versão**, escolha **Nova versão**.
4. Clique em **Implantar**.

Assim a URL `/exec` **continua a mesma** e não precisa mexer no site.
(Não use "Nova implantação" de novo: isso cria uma URL diferente.)

> Mudanças **na planilha** (presentes, status, recados) **não** precisam de nada disso:
> aparecem no site na hora.

---

## Dia a dia

### Conferir os pedidos (Pix)

- Cada vez que alguém clica em "Já fiz o Pix", aparece uma linha nova na aba **Pedidos**,
  com data, nome, mensagem, os presentes (ex.: `2x Bondinho; 1x AquaRio`) e o **total**
  (calculado pela planilha, não pelo convidado).
- O **status** começa como **a conferir**. Confira no extrato do banco se o Pix chegou e
  troque na listinha da célula para:
  - **recebido** — chegou certinho;
  - **não recebido** — o Pix não veio. O presente **volta a ficar disponível** no site.
- Enquanto está "a conferir" ou "recebido", o presente conta como dado (se tiver limite,
  aparece como esgotado no site).
- A coluna `itens_json` é usada pelo site para fazer as contas. **Não edite essa coluna.**
- **Valor livre:** quando o convidado escolhe quanto quer dar (de R$ 10 a R$ 5.000), aparece
  em `itens` como `Valor livre R$ 150,00` e entra no total. Não é um presente da aba Presentes.
- **Proteção contra robôs:** o mesmo nome só consegue mandar 5 pedidos/recados a cada 10 minutos.

### Esconder um recado do mural

Na aba **Mural**, desmarque a caixinha da coluna **visivel** (fica FALSE) da linha do recado.
Ele some do site na próxima vez que alguém abrir a página. Para mostrar de novo, marque a caixinha.
(Também dá para apagar a linha inteira.)

### Editar os presentes

Tudo pela aba **Presentes**, uma linha por presente:

| coluna      | o que é |
|-------------|---------|
| `id`        | código único, sem espaço nem acento (ex.: `bondinho`). **Não mude o id de um presente que já foi dado.** |
| `nome`      | título que aparece no site |
| `descricao` | texto curto |
| `valor`     | preço em reais, só o número (ex.: `120` ou `120,50`) |
| `emoji`     | emoji da ilustração |
| `cor`       | cor de fundo da ilustração (ex.: `#FFD6E0`) |
| `imagem`    | caminho da foto no site (ex.: `img/aquario.jpg`); vazio = ilustração |
| `limite`    | quantas vezes pode ser dado. Vazio = sem limite |
| `categoria` | `aniversario`, `passeios`, `praia` ou `natal` |
| `ativo`     | caixinha marcada = aparece no site. Desmarque para esconder sem apagar |

- **Novo presente:** escreva numa linha nova embaixo (com um `id` que ainda não exista) e
  marque **ativo**.
- **Tirar um presente:** desmarque **ativo** (melhor do que apagar a linha).
- Quando a planilha está ligada, é ela que manda: a lista em `js/presentes.js` só é usada
  no modo demonstração ou se a planilha estiver fora do ar. Se a coluna `imagem`/`emoji`/`cor`
  ficar vazia na planilha, o site usa o que está em `js/presentes.js` para aquele `id`.

---

## Problemas comuns

- **O site mostra a lista mas não grava / diz que não conseguiu falar com o servidor:**
  confira se a URL em `config.js` termina em `/exec` (não `/dev`) e se "Quem pode acessar"
  está como **Qualquer pessoa**.
- **Mudei o código e nada mudou:** faltou o passo 6 (nova versão).
- **Aparece "Aba Presentes não encontrada":** rode a função `configurar` (passo 3).
- **Não recebo e-mail:** confira `AVISAR_POR_EMAIL = true` e se você autorizou o envio de
  e-mail. O Google tem um limite diário de e-mails para contas gratuitas (cerca de 100 por dia).
