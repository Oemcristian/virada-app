# Páginas Viradas: especificação do app

Endereço: **paginasviradas.com.br**

Este é um app web onde qualquer pessoa envia os livros que leu no ano e recebe uma retrospectiva no formato stories, igual à de referência em `referencia/pagina/index.html`. No final, a pessoa baixa os cards em PNG para postar no Instagram.

---

## 1. Objetivo e princípios

- **Mesma cara da referência.** Use a mesma identidade visual: paleta riso, fontes Fraunces, DM Sans e Caveat, marca-páginas, folha pautada, elementos 3D e grão. A página de referência é a fonte da verdade do visual.
- **Sem IA na v1.** Todos os textos saem de regras e modelos com lacunas (seções 6 e 7).
- **Tudo no navegador.** Na v1 não existe servidor e nenhum dado é salvo. Os livros da pessoa não saem do computador dela, exceto nas buscas de capa e metadados (seção 5).
- **Mobile first.** Os cards são 9:16 e devem funcionar a partir de 360 × 640.
- **Português do Brasil** em todos os textos.

## 2. Stack sugerida

- HTML, CSS e JavaScript puro, ou Vite com JavaScript puro. Não precisa de React.
- PNG: `html-to-image` (npm) ou `html2canvas`. Exportar em 1080 × 1920.
- CSV: `papaparse`.
- Deploy: Vercel ou Netlify (site estático).

## 3. Fluxo do usuário

1. **Tela inicial:** título "Páginas Viradas", subtítulo "livros lidos em {ano}" e três botões:
   - **Importar do Goodreads (CSV)**
   - **Preencher na mão**
   - **Ver exemplo** (carrega `dados/exemplo-cris-goodreads.csv`)
2. **Importação:** a pessoa envia o arquivo. Mostre quantos livros foram encontrados no ano escolhido (por padrão, o ano atual).
3. **Revisão:** uma lista editável com os livros do ano. Colunas: capa, título, autor, tipo (Livro / Mangá / HQ), gênero, páginas, nota (0 a 5), data de conclusão, status (Concluído / Abandonado) e trechos marcados (opcional, número).
   - O gênero vem pré-preenchido por palpite (seção 5) e a pessoa confirma ou troca num menu.
   - Destaque em amarelo os campos vazios que importam: páginas e gênero.
   - Livro sem capa ganha um botão **"Enviar capa"**, que lê um arquivo de imagem local.
4. **Gerar:** monta os cards e abre o visualizador de stories, igual à referência: toque e setas, barra de progresso e animações.
5. **Baixar:** um botão **"Baixar todos (ZIP)"** e outro **"Baixar este card"**. Ao exportar, esconda as setas, a barra de progresso e a dica de toque, pare as animações (inclusive o anel giratório do card de perfil) e espere as fontes carregarem (`document.fonts.ready`).

## 4. Entrada de dados

### 4.1 CSV do Goodreads
Para exportar: Goodreads → My Books → Import and export → Export Library.

Colunas usadas (os nomes são exatamente estes, em inglês):

| Coluna | Uso |
|---|---|
| `Title` | título (remover o "(Series, #n)" do final para exibir) |
| `Author` | autor |
| `ISBN13` / `ISBN` | capa e metadados (vêm no formato `="978..."`, então limpe o `=` e as aspas) |
| `My Rating` | nota de 0 a 5 (0 significa sem nota) |
| `Number of Pages` | páginas (pode vir vazio) |
| `Date Read` | data de conclusão (`YYYY/MM/DD`) |
| `Exclusive Shelf` | `read` = lido; `currently-reading` e `to-read` são ignorados |
| `Bookshelves` | estantes da pessoa: use para gênero, tipo e abandono (ex.: `fantasia`, `manga`, `abandonado`, `dnf`) |
| `Original Publication Year` | ano de publicação (perfil de clássicos) |
| `Private Notes` | se tiver um número, use como "trechos marcados" |

- Filtre por `Exclusive Shelf = read` e por `Date Read` dentro do ano escolhido.
- Livros com estante `abandonado`, `dnf` ou `dropado` contam como **Abandonado**.
- O ano anterior é usado para o card de comparação.

### 4.2 Formulário manual
Os mesmos campos da tela de revisão, com o botão "+ adicionar livro". Guarde um rascunho em `localStorage` (envolto em try/catch).

### 4.3 Modelo de dados (por livro)
```js
{ titulo, autor, tipo: "Livro"|"Mangá"|"HQ", genero, paginas, nota, data: "YYYY-MM-DD",
  status: "Concluído"|"Abandonado", trechos: 0, isbn, capa: "url ou dataURL", anoPublicacao }
```

## 5. Capas e metadados (sem chave de API)

- **Capa por ISBN:** `https://covers.openlibrary.org/b/isbn/{ISBN13}-L.jpg?default=false`. Retorna 404 se não existir.
- **Busca por título:** `https://openlibrary.org/search.json?q={título}+{autor}&fields=title,cover_i,number_of_pages_median,subject,first_publish_year&limit=3`. Capa: `https://covers.openlibrary.org/b/id/{cover_i}-L.jpg`.
- **Páginas vazias:** use `number_of_pages_median`.
- **Palpite de gênero:** compare palavras de `subject` e de `Bookshelves` com a tabela abaixo. A primeira que bater vence.

| Gênero | Palavras-chave (minúsculas, sem acento) |
|---|---|
| Romance | romance, love, amor, romantic, romcom |
| Terror | horror, terror, ghost, haunted, monstro, sobrenatural |
| Suspense | thriller, mystery, misterio, crime, detective, policial, suspense |
| Fantasia | fantasy, fantasia, magic, magia, dragons, epic |
| Ficção Científica | science fiction, sci-fi, ficcao cientifica, dystopia, distopia, space |
| Não-Ficção | nonfiction, self-help, autoajuda, business, history, ciencia, ensaio |
| Biografia | biography, autobiography, memoir, biografia, memorias |
| Poesia | poetry, poesia, poems |
| Clássico | classics, classico |
| Filosofia | philosophy, filosofia, ethics, etica, existentialism, stoicism, psicanalise |
| Comédia | humor, comedy, comedia |
| Religião | religion, christian, faith, espiritualidade, religiao |
| Jovem Adulto | young adult, ya, juvenil |
| Shonen / Mangá | manga, shonen, shojo, seinen, quadrinho japones |
| HQ | comics, graphic novel, hq, quadrinhos |

- **Tipo:** se as estantes ou os assuntos tiverem manga, shonen ou shojo, o tipo é **Mangá**. Se tiverem comics, graphic novel ou hq, é **HQ**. Caso contrário, **Livro**.
- **Atenção:** o Open Library tem muitas capas em inglês. Sempre permita trocar a capa enviando uma imagem.
- **Cache:** guarde em `localStorage` por ISBN e título, para não repetir buscas.

## 6. Cálculos

Considere só os livros **Concluídos** do ano, exceto onde estiver indicado.

| Métrica | Como calcular |
|---|---|
| `total` | soma das páginas |
| `porDia` | `total / dias decorridos no ano` (até hoje, ou 365 se o ano já acabou) |
| `obras` | quantidade de concluídos |
| `livros`, `mangas`, `hqs` | quantidade por tipo |
| `pctManga` | páginas de mangá / total |
| `alturaM` | `round(total/2) * 0.0001` (folha de 0,1 mm, 2 páginas por folha), com 2 casas |
| `folhas` | `round(total/2)` |
| `autorDoAno` | autor com mais obras; empate decidido pelas páginas |
| `generoDoAno` | gênero com mais obras |
| `top5` | ordenado por nota (desc), empate decidido pelas páginas (desc) |
| `notaMedia` | média das notas maiores que 0, com 1 casa |
| `porMes` | livros por mês (jan a dez); meses futuros aparecem tracejados |
| `mesDeOuro` | mês com mais notas 5 (só aparece se houver ≥ 2 notas 5 no mesmo mês ou em até 30 dias) |
| `piores` | notas ≤ 2, mais os abandonados (inclui Abandonados) |
| `trechos` | soma de `trechos` (inclui Abandonados); o card só aparece se for > 0 |
| `vsAnoAnterior` | `obras / obrasAnoAnterior`, com 1 casa; o card só aparece se o ano anterior tiver ≥ 1 obra |
| `maiorSerie` | maior número de obras do mesmo autor (proxy de série) |
| `mediaPaginas` | `total / obras` |
| `pctClassicos` | % com `anoPublicacao < 1950` |

## 7. Cards (ordem, condições e textos)

Cada card segue o visual do card equivalente da referência. As lacunas ficam entre `{}`.

1. **Capa:** parede de capas inclinada + selo "Páginas Viradas / livros lidos em {ano}". *Sempre.*
2. **Página por página:** "{total}" gigante na vertical + {porDia} por dia, {obras} obras concluídas e {pctManga}% de mangá (esta linha só se `pctManga ≥ 20%`). Anotação: "e se empilhasse? →". *Sempre.*
3. **Pilha:** "Suas {total} páginas, uma em cima da outra, dariam {alturaM} m". A ilustração 3D compara com a geladeira (1,80 m), a porta (2,10 m), a trave do gol (2,44 m) e a cesta de basquete (3,05 m). Mostre só as referências entre 40% e 160% da altura da pessoa; se a pilha passar de 3,5 m, troque por ônibus (3,2 m), girafa (5,5 m) e poste (9 m). Anotação, conforme o caso: "{x} cm mais alta que uma porta!" ou "faltam {x} cm para a porta". *Sempre.*
4. **Comparado a {anoAnterior}:** "{vsAnoAnterior}×" + estantes 3D com as lombadas dos dois anos. *Só se houver ano anterior.* Se o ano atual for menor, troque o título por "Um ano mais tranquilo." e mostre a diferença sem drama.
5. **Linha do tempo:** "Nenhum mês ficou em branco." se todos os meses passados tiverem ≥ 1 livro; senão, "{n} meses com leitura." Grade 4 × 3 com as capas por mês.
6. **Autor do ano:** nome + "{n} livros e {páginas} páginas" + leque de capas + lista com data e estrelas. *Só se o autor tiver ≥ 2 obras.*
7. **Gênero do ano:** nome gigante + leque das capas do gênero + barras por gênero.
8. **Mangás:** pilhas 3D por série. *Só se `pctManga ≥ 20%`.*
9. **Top 5:** o 1º em destaque. *Precisa de ≥ 3 obras com nota.*
10. **Trechos marcados:** número gigante + barras por livro. *Só se `trechos > 0`.*
11. **Frase do ano:** *opcional*; aparece se a pessoa colar uma frase na revisão.
12. **Mês de ouro:** "As duas únicas notas 5 vieram em {dias} dias." *Só se `mesDeOuro` existir.*
13. **Nem tudo foram flores:** média gigante + estrelas proporcionais + até 3 piores. *Só se houver piores.*
14. **Perfil de leitor:** nome do perfil + descrição + selo com o número que justifica o perfil + anel de capas (seção 8). *Sempre.*
15. **Baseado no seu perfil:** recomendação de livro com link de afiliado (seção 12). *Sempre que houver recomendação.*
16. **Resumo:** "E a história continua." + ficha amarela com todas as capas, os números principais e o carimbo "lido {ano}". *Sempre.*

## 8. Perfis de leitor

As regras completas e os textos estão em `perfis.json`. Algoritmo:

1. Calcule as métricas (seção 6) e a fração de obras por gênero.
2. Percorra `perfis.json → perfis` **na ordem**. O primeiro cuja `regra` for verdadeira é o **perfil principal**.
3. Depois, procure em `tracos` o primeiro traço verdadeiro que seja diferente do principal. Ele aparece como selo secundário (ex.: "+ traço: Maratonista de Sagas").
4. Se nada bater, use `perfilPadrao`.
5. Preencha as lacunas do texto com os números reais.

## 9. Testes de aceitação

Use `dados/exemplo-cris-goodreads.csv` com o ano **2026**. Os resultados precisam bater com a referência:

| Resultado | Valor esperado |
|---|---|
| Obras concluídas | 18 (17 + 1 HQ) |
| Total de páginas | 42.134 |
| Páginas por dia | 124 (em 5/dez) |
| Altura da pilha | 2,11 m |
| Folhas | 21.067 |
| Autor do ano | Brandon Sanderson, 6 livros, 3.328 páginas |
| Gênero do ano | Fantasia (8) |
| Top 5 | O Nome do Vento, A Guerra dos Tronos, Bleach, Naruto, O Herói das Eras |
| Nota média | 3,4 |
| Trechos | 75 |
| Comparação com 2025 | 4,5× |
| Perfil principal | Explorador de Mundos (traço: Maratonista de Sagas) |

No exemplo, "Roube como um artista" (2025) está com 160 páginas, que é o número real; na referência ele aparecia com 16. Por isso, as páginas de 2025 no app podem diferir da referência.

## 10. Ordem de trabalho (uma etapa por vez, testando ao final de cada uma)

1. Estrutura do projeto + visualizador de cards copiando o visual da referência, ainda com os dados fixos.
2. Importação do CSV e tela de revisão.
3. Cálculos + testes de aceitação (seção 9).
4. Cards dinâmicos com condições e textos.
5. Perfis por regras.
6. Busca de capas e metadados.
7. Exportação em PNG e ZIP.
8. Formulário manual e rascunho.
9. Deploy.

## 11. Observações sobre a referência

- `referencia/pagina/index.html` foi feito em várias rodadas e tem **camadas de CSS sobrepostas com `!important`**. No app novo, junte tudo numa folha de estilo limpa, mantendo o resultado visual.
- Os dados da referência estão fixos no array `B` do script. No app, eles viram dados importados.
- `referencia/prints/` mostra como cada card deve ficar.
- As fontes estão em `referencia/pagina/fonts/`. Use os arquivos locais (`@font-face`), não o Google Fonts.

## 12. Marca d'água, recomendação e afiliados

### 12.1 Marca d'água
- Todo card exportado em PNG leva no rodapé, discreto: **"faça o seu em paginasviradas.com.br"**.
- No visualizador, a marca também aparece no card de resumo.

### 12.2 Recomendação "Baseado no seu perfil"
- O catálogo está em `recomendacoes.json`: `perfis` (gêneros por perfil, em ordem de prioridade), `generos` (livros por gênero, com `asin` e `motivo`) e `padrao`.
- **Pontuação de cada livro do catálogo:** +5 se for do autor do ano e a pessoa não leu; +3 se o gênero for o gênero do ano; +2 se for o 2º gênero mais lido; +2 se o gênero estiver na lista do perfil principal; −3 se a pessoa abandonou um livro do mesmo autor. **+2 se o livro tiver `"joia": true`** (menos conhecido, mas bem avaliado). **Exclua os já lidos** (compare ISBN-10/13 e título normalizado sem acento e minúsculo).
- Mostre o de maior nota em destaque e os 2 seguintes como alternativas. Entre os 3, pelo menos 1 precisa ser `joia`. Se não houver, troque a última alternativa pela joia de maior nota. Empate: mantenha a ordem do catálogo.
- **Reserva:** se nenhum livro tiver nota > 0, busque no Open Library por assunto (`https://openlibrary.org/search.json?subject={gênero em inglês}&language=por&sort=rating&fields=title,author_name,isbn,cover_i&limit=20`), pegue o primeiro não lido com ISBN começando com 97885 ou 97865 e converta para ISBN-10 (que serve de ASIN). Se nada servir, use `padrao`.
- **Frase de motivo:** use a regra que mais pontuou, por exemplo "Porque você leu {n} livros de {autor}" ou "Porque {gênero} foi o seu gênero do ano". Se não houver, use o campo `motivo` do catálogo.

### 12.3 Link de afiliado
- `src/config.js`: `export const AMAZON_TAG = "paginasviradas-20";` (troque pelo seu ID de Associado).
- Link: `https://www.amazon.com.br/dp/{asin}?tag={AMAZON_TAG}`, com `target="_blank" rel="sponsored noopener"`.
- Abaixo do botão, texto pequeno obrigatório: **"Link de afiliado: posso ganhar uma comissão sem custo extra para você."**
- Capa da recomendação: Open Library pelo ISBN. **Não use imagens da Amazon** fora das ferramentas oficiais do programa.
- No PNG exportado, esconda o botão e o aviso e mostre "paginasviradas.com.br" no lugar.
