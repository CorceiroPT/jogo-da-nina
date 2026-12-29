// Os 10 níveis. Mexer aqui muda a dificuldade sem tocar no resto do jogo.
// tempo: segundos · rato: velocidade a fugir (a Nina corre a 3,3 m/s) · ve: a que distância o rato foge (m)
// para: quanto tempo fica quieto (s) · esconde: 0 a 1, gosto por ficar debaixo dos móveis · fugas: vezes que um gato foge
// faro: descanso entre farejadelas (s) · dia/noite: cor e força das duas luzes · luzes: lâmpadas · arvore: árvore de Natal · lanterna: luz na coleira
// robo: o Dreame, a partir do nível 5 · vel: velocidade (m/s) · procura: 0 a 1, quantas vezes vai limpar para onde a Nina está · multa: pontos que se perdem por toque
export const NIVEIS = [
  { nome: 'Bom dia, Nina', dica: 'Os ratos ainda estão ensonados.', tempo: 210, rato: 0.7, ve: 0.7, para: 5, esconde: .1, fugas: 0, faro: 5, dia: [1.7, 1.7, 1.7], noite: [0, 0, 0], luzes: .15, arvore: .5, lanterna: 0, ceu: 'dia' },
  { nome: 'Hora do pequeno-almoço', dica: 'Já há quem corra atrás das migalhas.', tempo: 205, rato: 1.0, ve: 0.9, para: 4.5, esconde: .2, fugas: 0, faro: 6, dia: [2, 1.95, 1.85], noite: [0, 0, 0], luzes: .15, arvore: .5, lanterna: 0, ceu: 'dia' },
  { nome: 'A sesta', dica: 'Agora os ratos fogem quando te veem.', tempo: 200, rato: 1.3, ve: 1.2, para: 4, esconde: .3, fugas: 0, faro: 7, dia: [1.75, 1.5, 1.12], noite: [0, 0, 0], luzes: .15, arvore: .5, lanterna: 0, ceu: 'tarde' },
  { nome: 'Fim de tarde', dica: 'Os gatos acordaram e já não esperam por ti.', tempo: 195, rato: 1.55, ve: 1.4, para: 3.5, esconde: .35, fugas: 1, faro: 8, dia: [1.25, .78, .48], noite: [.28, .28, .28], luzes: .6, arvore: .8, lanterna: 0, ceu: 'poente' },
  { nome: 'Acendem-se as luzes', dica: 'O Dreame saiu da base e anda a limpar.', tempo: 190, rato: 1.75, ve: 1.6, para: 3.2, esconde: .45, fugas: 1, faro: 9, dia: [.16, .2, .36], noite: [.85, .85, .85], luzes: 1, arvore: 1, lanterna: 0, ceu: 'anoitecer', robo: { vel: 0.8, procura: 0.3, multa: 5 } },
  { nome: 'Cheira a jantar', dica: 'Mais depressa! Eles também têm fome.', tempo: 185, rato: 1.95, ve: 1.8, para: 2.8, esconde: .5, fugas: 1, faro: 10, dia: [.02, .03, .06], noite: [1, 1, 1], luzes: 1, arvore: 1, lanterna: 0, ceu: 'noite', robo: { vel: 1.1, procura: 0.36, multa: 6 } },
  { nome: 'Serão', dica: 'Meia-luz, bom para quem se esconde.', tempo: 180, rato: 2.15, ve: 2.0, para: 2.5, esconde: .55, fugas: 2, faro: 11, dia: [.03, .04, .08], noite: [.36, .34, .32], luzes: .7, arvore: 1, lanterna: 0, ceu: 'noite', robo: { vel: 1.4, procura: 0.42, multa: 7 } },
  { nome: 'Luzes apagadas', dica: 'A lanterna da coleira ajuda. Procura olhos a brilhar.', tempo: 180, rato: 2.3, ve: 2.0, para: 2.3, esconde: .6, fugas: 2, faro: 12, dia: [.05, .075, .17], noite: [.02, .02, .02], luzes: .05, arvore: 1, lanterna: 1, ceu: 'noite', robo: { vel: 1.7, procura: 0.48, multa: 8 } },
  { nome: 'Faltou a luz', dica: 'Nem a árvore de Natal brilha.', tempo: 175, rato: 2.45, ve: 2.2, para: 2.1, esconde: .65, fugas: 2, faro: 13, dia: [.04, .06, .14], noite: [0, 0, 0], luzes: 0, arvore: 0, lanterna: 1, ceu: 'noite', robo: { vel: 2.0, procura: 0.54, multa: 9 } },
  { nome: 'A grande noite dos ratos', dica: 'Trovoada! Cada relâmpago mostra a casa toda.', tempo: 170, rato: 2.6, ve: 2.4, para: 1.9, esconde: .7, fugas: 3, faro: 14, dia: [.03, .045, .11], noite: [0, 0, 0], luzes: 0, arvore: .7, lanterna: .85, trovoada: true, ceu: 'trovoada', robo: { vel: 2.35, procura: 0.6, multa: 10 } },
];
export const PONTOS = { rato: 1, gato: 10, especial: 20 };
// Quem encontra depressa multiplica: segundos desde a última descoberta → vezes
export const RITMO = [[6, 5], [12, 4], [20, 3], [32, 2]];
export const OSSOS = 3;              // vidas
export const SEGUNDOS_POR_OSSO = 45; // tempo que um osso compra
