// Pontuações máximas. Este ficheiro é o único que sabe onde elas ficam.
// Hoje: neste aparelho (localStorage). Para uma tabela comum a todos, trocar o corpo de lista() e junta() por pedidos
// a um serviço (por exemplo Supabase ou Firebase); o resto do jogo já espera por elas (await) e não muda.
const CHAVE = 'nina.placar.v1', MAX = 10;
const le = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const poe = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem memória neste browser */ } };
let memoria = null;                  // se o browser não deixar guardar, vale até fechar a página
const tudo = () => memoria ?? (memoria = le(CHAVE, []).filter(l => l && Number.isFinite(l.pontos)));

export async function lista() { return tudo().slice(0, MAX); }
export async function entra(pontos) { const t = await lista(); return pontos > 0 && (t.length < MAX || pontos > t[t.length - 1].pontos); }
export async function junta({ nome, pontos, nivel }) {
  const linha = { nome: String(nome).trim().slice(0, 12) || 'NINA', pontos, nivel, quando: Date.now() };
  memoria = [...tudo(), linha].sort((a, b) => b.pontos - a.pontos || a.quando - b.quando).slice(0, MAX);
  poe(CHAVE, memoria); return memoria.indexOf(linha);
}
export const preferencias = { le: (k, d) => le('nina.' + k, d), poe: (k, v) => poe('nina.' + k, v) };
