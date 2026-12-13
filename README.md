# 🎻 Dedo Certo

Treino de escalas no violino, na 1ª posição. O app mostra a nota, você toca e ele diz se está certa. Num braço de violino em escala real, ele mostra **onde o dedo deve cair** e **onde o seu dedo caiu**, com a distância em milímetros.

**Use:** https://orander.github.io/dedo-certo/

## Como funciona

1. Escolha a escala: cromática de Dó a Dó (com ♯ subindo e ♭ descendo, só ♯ ou só ♭), maiores ou menores harmônicas. Depois escolha a extensão (1 oitava, 2 oitavas ou toda a 1ª posição), a ordem (subindo, descendo ou sorteadas) e o rigor.
2. O app mostra a nota na pauta, o nome, a corda e o dedo, e marca no braço onde o dedo deve cair.
3. Você toca. Quando a nota firma, ele diz se está **certa**, **alta** ou **baixa** (e quantos milímetros mover o dedo), ou se você tocou outra nota. A barra no braço mostra onde o dedo caiu.
4. Certa: vai para a próxima. Errada: corrija e toque de novo. **🔊 Ouvir a nota** toca a nota antes, mas aí ela não conta como "de primeira".
5. No fim, o relatório mostra, dedo por dedo, se ele cai no lugar, alto, baixo ou cada vez num lugar, e um mapa no braço com onde cada dedo caiu da primeira vez.

O lugar é calculado pela afinação: a nota a *n* semitons da corda solta fica a L·(1 − 2^(−n/12)) da pestana, em que L é o comprimento da corda (328 mm no violino 4/4; há opções para 3/4, 1/2 e 1/4). Por isso o violino precisa estar afinado.

## Rodar

Não precisa instalar nada: é HTML e JavaScript puro. O microfone só funciona em `https://` ou em `localhost`:

```
py -m http.server 8000
```

e abra http://localhost:8000. Nada é gravado nem enviado; o histórico fica no próprio navegador.
