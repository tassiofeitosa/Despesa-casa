# Diário da viagem da Eva 🎂🌊

Site do 1º aniversário e 2º Natal da Eva no Rio (21 a 25/12/2026): um vídeo de cada passeio, dia a dia, e um mural de recados.
(Antes era a lista de presentes com Pix; o código do Pix e do Apps Script continua no repositório, mas a página não usa mais.)

## Como publicar um vídeo

1. Suba o vídeo no YouTube como **Não listado**.
2. Em `js/diario.js`, cole o link no campo `video` do momento (link normal, youtu.be ou Shorts).
   Gravou deitado o celular? Troque `formato` para `"horizontal"`.
3. Envie para o GitHub: o Netlify atualiza o site sozinho.

Link direto para um vídeo: `https://aniversario-1ano-eva.netlify.app/#v-<id>` (ex.: `#v-bondinho`).

## Onde mexer

| O quê | Onde |
|---|---|
| Vídeos, títulos e textos de cada momento | `js/diario.js` |
| Título, textos do topo, data, fotos da Eva | `js/config.js` |
| Recados do mural | Planilha Google (aba Mural) |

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
