# Kit Virada de Página: como usar no Antigravity

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `ESPECIFICACAO.md` | Tudo o que o app precisa fazer: fluxo, cálculos, cards e testes |
| `perfis.json` | Os perfis de leitor (por gênero e por comportamento), com regras e textos |
| `PROMPTS.md` | Os textos exatos para colar no agente, na ordem |
| `dados/exemplo-cris-goodreads.csv` | Seus livros de 2025 e 2026 no formato do Goodreads, para testar |
| `referencia/pagina/` | A página atual (index.html + capas + fontes), que serve de modelo visual |
| `referencia/prints/` | Imagem de cada um dos 16 cards |

## Passo a passo

1. **Descompacte** o .zip numa pasta fácil de achar, por exemplo `Documentos/virada-de-pagina-kit`.
2. **Abra o Antigravity** e escolha **Open Folder** (ou File → Open Folder). Selecione a pasta `virada-de-pagina-kit`, a que tem o LEIA-ME.md dentro. Assim o agente enxerga e lê todos os arquivos.
3. **Escolha o modelo** no painel do agente. Para este projeto, prefira o mais forte disponível, como Gemini Pro em modo alto ou Claude Sonnet.
4. Se aparecer a opção, use o modo **Planning** nas primeiras etapas. Nele, o agente mostra um plano antes de mexer no código.
5. **Abra o `PROMPTS.md`**, copie o **Prompt 0** e cole no chat do agente.
6. Leia o plano que ele devolver, responda as dúvidas e mande o **Prompt 1**. Depois siga um prompt por vez.

## Como fazer o agente ler os arquivos

- Com a pasta aberta, o agente já tem acesso a tudo. Basta pedir pelo nome: "leia o ESPECIFICACAO.md".
- No campo do chat, digite **@** e escolha o arquivo na lista, se o seu Antigravity oferecer isso. Assim ele fica anexado à mensagem.
- Para imagens, peça "veja as imagens em referencia/prints/". Se ele não conseguir abrir, arraste o arquivo da imagem para o chat.
- Se ele "esquecer" algo depois de muitas mensagens, peça de novo: "releia a seção 7 da ESPECIFICACAO.md".

## O que você precisa ter instalado

- **Node.js** (versão LTS), para rodar o projeto localmente. O agente avisa se faltar algo.
- **Git**, opcional mas recomendado: peça ao agente para fazer commits a cada etapa.
- **Conta na Vercel** (grátis), só na última etapa, para publicar.

## Para os seus testes

Com o CSV de exemplo e o ano 2026, o app tem que reproduzir o seu Virada de Página: 18 obras, 42.134 páginas, 2,11 m, Sanderson, Fantasia, "Explorador de Mundos". Se bater, a lógica está certa.

Para testar com outra pessoa, peça o CSV do Goodreads dela (Goodreads → My Books → Import and export → Export Library).
