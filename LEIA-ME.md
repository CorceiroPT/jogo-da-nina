# Nina e os doze ratos

Um jogo para o browser, no telemóvel ou no computador. És a Nina, uma cadela arraçada de Border Collie, e há 12 ratos e 3 gatos à solta pela casa. Encontra-os com o focinho. Ninguém se magoa.

**Jogar:** https://corceiropt.github.io/jogo-da-nina/

## Regras

| | Pontos |
|---|---|
| Rato (12 por nível) | 1 |
| Gato (2 por nível) | 10 |
| Gato fantasma (1 por nível, preto, com guizo, muito bem escondido) | 20 e um osso de volta |
| Tocar no Dreame (a partir do nível 5) | perde 5 no nível 5, 6 no 6, até 10 no 10 |

- **Depressa vale mais:** cada achado multiplica por 5 nos primeiros 6 segundos desde o achado anterior, depois por 4, 3, 2 e 1.
- O nível acaba quando se apanham os 12 ratos. Cada 3 segundos que sobram dão 1 ponto.
- Há 3 ossos por jogo. Se o tempo acaba, um osso compra 45 segundos.
- São 10 níveis, da manhã à noite de trovoada: os ratos correm mais, veem mais longe e escondem-se melhor, e os gatos fogem.
- **O Dreame** fica a carregar até ao nível 4. A partir do 5 anda a limpar, cada vez mais rápido, e vai mais vezes para onde a Nina está. Ouve-se a chegar e aparece no mapa. Depois de um toque há 2 segundos de descanso. Os pontos nunca descem abaixo de zero.

| | Computador | Telemóvel |
|---|---|---|
| Andar | W A S D ou setas | polegar esquerdo |
| Olhar | rato | polegar direito |
| Farejar (mostra o rato mais perto) | Espaço ou botão direito | botão |
| Ladrar (fá-los sair de debaixo dos móveis) | F ou clique | botão |
| Pausa, som | P, M | botões |

## O que há aqui

Não há passos de construção: são páginas simples, basta publicá-las. Para experimentar no computador é preciso um servidor local, por exemplo `python3 -m http.server`, e abrir http://localhost:8000 (abrir o `index.html` com dois cliques não funciona).

| Ficheiro | Para que serve |
|---|---|
| `js/niveis.js` | **Dificuldade, tempos e pontos.** É por aqui que se afina o jogo. |
| `js/placar.js` | Pontuações máximas. Único ficheiro que sabe onde ficam guardadas. |
| `js/jogo.js` | O jogo: ratos, gatos, pontos, ecrãs. |
| `js/bichos.js` | A Nina, os ratos, os gatos e o Dreame, desenhados por programa. |
| `js/casa.js`, `js/mapa.js` | A casa e a luz; por onde cada bicho passa. |
| `js/controlos.js`, `js/som.js` | Comandos; sons e música, também feitos por programa. |
| `index.html`, `estilo.css` | Textos e aspeto dos ecrãs. |
| `casa/` | A casa já preparada para o jogo. Não se edita à mão. |
| `ferramentas/preparar_casa.py` | Faz a pasta `casa/` a partir do modelo 3D original. |
| `bibliotecas/`, `letra/` | three.js 0.180 (MIT) e a letra Grandstander (OFL). |

**Ao publicar uma versão nova**, subir o número em `?v=2` no `index.html` e nas linhas `import` dos ficheiros que mudaram (o mesmo número em todas as linhas do mesmo ficheiro). Assim ninguém fica com metade da versão antiga na memória do browser.

## Continuar noutro projeto

Basta este repositório para mudar tudo menos a casa. Para mexer na casa (um móvel que mude de sítio, por exemplo) são precisos também o `casa.json` e o `casa.glb` originais, que **não estão aqui de propósito**, porque são privados. Com eles numa pasta à parte:

```
pip install trimesh embreex scipy pillow numpy shapely networkx
python3 ferramentas/preparar_casa.py PASTA_PRIVADA . 512
```

Demora uns minutos: além da forma, calcula a luz do dia e a dos candeeiros.

**Nunca pôr aqui** o `casa.json`, o `casa.glb`, fotografias da casa ou nomes de pessoas. O repositório é público.

## Uma tabela de pontuações comum a todos

Hoje cada aparelho guarda a sua. O GitHub Pages só mostra ficheiros, não os grava, e uma chave de escrita dentro do jogo ficaria à vista de toda a gente. Para uma tabela comum é preciso um pequeno serviço (por exemplo Supabase ou Firebase, ambos com plano gratuito). A mudança fica toda em `js/placar.js`: trocar o interior de `lista()` e de `junta()`.
