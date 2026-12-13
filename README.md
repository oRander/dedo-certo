# 🎻 Dedo Certo

Treino de escalas no violino, na 1ª posição. O app ouve pelo microfone e mostra, num braço de violino em escala real, **onde o dedo deve cair** e **onde o seu dedo está agora**, com a distância em milímetros.

## Como funciona

1. Escolha a tonalidade (maiores e menores harmônicas), a extensão (1 oitava, 2 oitavas ou toda a 1ª posição), a direção e o rigor.
2. Para cada nota, o braço marca o lugar do dedo (como as fitas que se colam no violino) e a nota seguinte.
3. Toque com o arco. Uma barra mostra onde o seu dedo está e o texto diz quanto recuar (para a pestana) ou avançar (para o cavalete).
4. A nota passa quando você a segura afinada. **🔊 Ouvir a nota** toca a nota antes, mas aí ela não conta como "de primeira".
5. No fim, o relatório mostra, dedo por dedo, se ele cai no lugar, alto, baixo ou cada vez num lugar, e um mapa no braço com onde cada dedo caiu de primeira.

O lugar é calculado pela afinação: a nota a *n* semitons da corda solta fica a L·(1 − 2^(−n/12)) da pestana, em que L é o comprimento da corda (328 mm no violino 4/4; há opções para 3/4, 1/2 e 1/4). Por isso o violino precisa estar afinado.

## Rodar

Não precisa instalar nada: é HTML e JavaScript puro. O microfone só funciona em `https://` ou em `localhost`:

```
py -m http.server 8000
```

e abra http://localhost:8000. Nada é gravado nem enviado; o histórico fica no próprio navegador.
