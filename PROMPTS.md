# Prompts para o agente (copie e cole um de cada vez)

Mande **um prompt por vez**. Só passe para o próximo quando a etapa estiver funcionando e você tiver testado.

---

## Prompt 0: leitura e plano (mande este primeiro)

```
Leia com atenção todos os arquivos deste projeto antes de escrever qualquer código:
- ESPECIFICACAO.md (a especificação completa)
- perfis.json (regras e textos dos perfis de leitor)
- dados/exemplo-cris-goodreads.csv (dados de exemplo)
- referencia/pagina/index.html (a página de referência; é ela que define o visual)
- as imagens em referencia/prints/ (como cada card deve ficar)

Depois de ler, me responda em português com:
1. Um resumo de 5 linhas do que vamos construir.
2. O plano de pastas e arquivos do projeto.
3. Dúvidas ou pontos da especificação que estejam ambíguos.

Não escreva código ainda. Espere eu aprovar o plano.
```

---

## Prompt 1: estrutura e visual

```
Plano aprovado. Faça a etapa 1 da seção 10 da ESPECIFICACAO.md:
crie a estrutura do projeto e o visualizador de stories copiando o visual de
referencia/pagina/index.html, ainda com os dados fixos.
Junte o CSS numa folha só (sem as camadas de !important da referência) e use as
fontes locais de referencia/pagina/fonts. Quando terminar, abra no navegador e
compare cada card com as imagens de referencia/prints/. Me mostre o resultado.
```

## Prompt 2: importação e revisão

```
Faça a etapa 2: importação do CSV do Goodreads (seção 4.1) e a tela de revisão (seção 3, item 3).
Teste importando dados/exemplo-cris-goodreads.csv com o ano 2026: devem aparecer 19 livros,
sendo 18 concluídos e 1 abandonado.
```

## Prompt 3: cálculos

```
Faça a etapa 3: implemente os cálculos da seção 6 e rode os testes de aceitação da seção 9
com o CSV de exemplo. Me mostre uma tabela com o valor esperado e o valor obtido
para cada item. Corrija até tudo bater.
```

## Prompt 4: cards dinâmicos

```
Faça a etapa 4: troque os dados fixos pelos calculados e implemente as condições de cada card
da seção 7 (quando aparece e quando some) e os textos com lacunas.
Teste também com um CSV inventado de alguém que lê só romance, sem mangá e sem ano anterior,
para ver os cards sumindo e os textos mudando.
```

## Prompt 5: perfis

```
Faça a etapa 5: perfis de leitor por regras, usando perfis.json, conforme a seção 8.
Com o CSV de exemplo, o resultado deve ser "Explorador de Mundos" com o traço "Maratonista de Sagas".
Crie 3 CSVs de teste (muito romance, muito terror, muito suspense) e mostre o perfil de cada um.
```

## Prompt 6: capas

```
Faça a etapa 6: busca de capas e metadados pelo Open Library (seção 5), com cache em localStorage
e o botão "Enviar capa" para trocar a capa manualmente.
```

## Prompt 7: exportar PNG

```
Faça a etapa 7: exportação de cada card em PNG 1080x1920 e do ZIP com todos, seguindo a seção 3, item 5.
Garanta que as fontes carregaram e que o anel giratório do card de perfil fica parado,
com os livros em pé.
```

## Prompt 8: formulário manual

```
Faça a etapa 8: formulário manual com rascunho salvo no navegador.
```

## Prompt 9: publicar

```
Faça a etapa 9: prepare o projeto para publicar na Vercel e me explique o passo a passo para colocar no ar.
```

---

## Dicas para quando algo der errado

- **Ficou diferente do visual:** "Compare o card X com referencia/prints/virada-de-pagina-0X.jpg e deixe igual."
- **Um número errado:** "O item X da seção 9 deveria dar Y e está dando Z. Investigue e corrija."
- **O agente se perdeu:** "Releia a ESPECIFICACAO.md, seção N, e refaça só essa parte."
- **Antes de grandes mudanças:** "Faça um commit no git antes de mexer."
