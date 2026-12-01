# Lista de presentes da Eva 🎂🌊

Site da lista de presentes do 1º aniversário da Eva (viagem ao Rio, 22/12/2026).
O convidado escolhe experiências e paga por **Pix direto para a conta do papai**: sem intermediário e sem taxa.

## Como funciona

```
Convidado → site (Netlify, grátis) → gera QR Code / Pix copia e cola com o valor exato
                    │
                    └→ "Já fiz o Pix" + mensagem → Apps Script → Planilha Google
                                                     (Presentes · Pedidos · Mural)
```

O Pix não é confirmado automaticamente. Cada pedido entra na aba **Pedidos** como "a conferir". Confira no extrato e mude para "recebido" ou "não recebido". Pedidos marcados como "não recebido" liberam o presente de novo.

## Onde mexer

| O quê | Onde |
|---|---|
| Chave Pix, textos, data, foto da Eva | `js/config.js` |
| Presentes (antes de ligar a planilha) | `js/presentes.js` |
| Presentes, pedidos e recados (depois de ligar) | Planilha Google |
| Fotos | pasta `img/`, depois preencha `imagem` (presentes) ou `evento.foto` (config) |

## Colocar no ar

1. **Planilha e Apps Script:** siga `apps-script/COMO_PUBLICAR.md` e cole a URL `/exec` em `apiUrl` no `js/config.js`.
   Sem isso, o site funciona em **modo demonstração**: os pedidos ficam salvos só no navegador de quem testou.
2. **Netlify:** entre em app.netlify.com com o GitHub e siga *Add new site → Import an existing project*.
   Escolha este repositório, coloque **Base directory = `lista-eva`** e deixe o comando de build vazio. Depois é só fazer o deploy.
   Em *Site configuration → Change site name* dá para escolher o endereço, por exemplo `aniversario-eva.netlify.app`.
   Cada alteração enviada ao GitHub atualiza o site sozinha.

## Testes

```
node lista-eva/tests/pix.test.js
node lista-eva/tests/apps-script.test.js
```
