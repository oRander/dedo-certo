// Dedo Certo: o app mostra a nota (pauta, nome e lugar no braço), você toca e ele diz se está certa.
// Certa: vai para a próxima. Errada: diz se ficou alta ou baixa (e quantos mm) e você toca de novo.

const $ = id => document.getElementById(id);
const loja = {
  ler(k, padrao) { try { const v = localStorage.getItem('dedo-' + k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } },
  gravar(k, v) { try { localStorage.setItem('dedo-' + k, JSON.stringify(v)); } catch {} },
};

const RIGOR = { leve: 25, normal: 15, exigente: 8 };   // tolerância em cents
const SORTEADAS = 16;
const ESTAVEL = 12;          // leituras seguidas (≈0,2 s) para a nota contar como "firme"
const ESPALHA = 30;          // variação máxima (cents) entre essas leituras
const ATAQUE = 4;            // leituras ignoradas no começo de cada arcada

const op = Object.assign({ tom: 'D', ext: '1', direcao: 'sobeDesce', rigor: 'normal', tamanho: '4/4', quarto: false }, loja.ler('opcoes', {}));
if (!RIGOR[op.rigor]) op.rigor = 'normal';
const salvar = () => loja.gravar('opcoes', op);
const tomAtual = () => TONALIDADES.find(t => t.id === op.tom) || TONALIDADES[0];
const chaveExercicio = () => `${op.tom}|${op.ext}|${op.direcao}|${op.quarto ? 4 : 0}`;
const fmtMm = mm => `${Math.abs(mm).toFixed(1).replace('.', ',')} mm`;
const mediana = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const rotuloCurto = n => n.off === 0 ? `corda ${CORDAS[n.corda].nome} solta` : `${n.rotulo} na corda ${CORDAS[n.corda].nome}`;

function notasDoExercicio() {
  if (op.direcao !== 'sorteada') return montarEscala(tomAtual(), op.ext, op.direcao, op.quarto);
  // na cromática sorteia entre as duas grafias (Dó♯ e Ré♭), que se escrevem diferente na pauta
  const escala = montarEscala(tomAtual(), op.ext, tomAtual().modo === 'cromatica' ? 'sobeDesce' : 'sobe', op.quarto), r = [];
  while (r.length < SORTEADAS) {
    const n = escala[Math.floor(Math.random() * escala.length)];
    if (r.length && r[r.length - 1].m === n.m) continue;
    r.push(n);
  }
  return r;
}

function mostrar(tela) {
  for (const id of ['telaConfig', 'telaTreino', 'telaRelatorio']) $(id).hidden = id !== tela;
  redesenhar();
}

// ---------- Configuração ----------
function renderConfig() {
  comprimento = TAMANHOS[op.tamanho];
  const opcao = t => `<option value="${t.id}">${nomeTom(t)}</option>`;
  $('tom').innerHTML = `<optgroup label="Cromática: todas as notas, com ♯ e ♭">${TONALIDADES.filter(t => t.grupo).map(opcao).join('')}</optgroup>`
    + `<optgroup label="Escalas maiores e menores">${TONALIDADES.filter(t => !t.grupo).map(opcao).join('')}</optgroup>`;
  $('tom').value = op.tom;
  const exts = extensoes(tomAtual());
  if (!exts.some(e => e.id === op.ext)) op.ext = '1';
  $('ext').innerHTML = exts.map(e => `<option value="${e.id}">${e.nome}</option>`).join('');
  $('ext').value = op.ext;
  $('direcao').value = op.direcao; $('rigor').value = op.rigor; $('tamanho').value = op.tamanho; $('quarto').checked = op.quarto;

  const notas = montarEscala(tomAtual(), op.ext, op.direcao === 'sorteada' ? 'sobe' : op.direcao, op.quarto);
  $('previa').innerHTML = notas.map(n => `<li style="--cor:${COR_DEDO[n.dedo]}" title="${rotuloCurto(n)}"><b>${n.nome}</b><small>${n.dedo}</small></li>`).join('');
  const u = loja.ler('ultimas', {})[chaveExercicio()];
  $('ultima').textContent = u ? `Da última vez (${new Date(u.data).toLocaleDateString('pt-BR')}): ${u.primeira} de ${u.total} notas certas de primeira.` : '';
  redesenhar();
}

for (const id of ['tom', 'ext', 'direcao', 'rigor', 'tamanho']) $(id).addEventListener('change', () => { op[id] = $(id).value; salvar(); renderConfig(); });
$('quarto').addEventListener('change', () => { op.quarto = $('quarto').checked; salvar(); renderConfig(); });

// ---------- Treino ----------
let T = null;

async function comecar() {
  obterAudio();
  if (!await ligarMicrofone()) {
    alert('Não foi possível usar o microfone. Permita o acesso no navegador e tente de novo.');
    return;
  }
  const notas = notasDoExercicio();
  T = { notas, i: 0, resultados: [], quadro: (T?.quadro || 0) + 1, ultimo: performance.now(), silencioAte: 0, bloqueio: null };
  $('tEscala').textContent = `${nomeTom(tomAtual())} · ${notas.length} notas`;
  mostrar('telaTreino');
  novaNota();
  passo(T.quadro);
}

function novaNota() {
  // tentativas: cada vez que você toca a nota; a primeira é a que conta no relatório
  T.N = { tentativas: [], ouviu: false };
  T.leituras = []; T.vistas = 0; T.julgado = null; T.passando = false;
  const n = T.notas[T.i];
  $('tPauta').innerHTML = pautaSvg(n);
  $('tNota').textContent = n.nome;
  $('tNota').style.color = COR_DEDO[n.dedo];
  $('tDedo').textContent = n.off === 0 ? `corda ${CORDAS[n.corda].nome} solta` : `${n.rotulo} · corda ${CORDAS[n.corda].nome}`;
  veredito('', 'Toque a nota.');
  renderFichas();
}

function veredito(cls, texto, detalhe = '') {
  const el = $('tVeredito');
  el.className = 'veredito ' + cls;
  el.innerHTML = `<b>${texto}</b>${detalhe ? `<span>${detalhe}</span>` : ''}`;
}

function renderFichas() {
  $('tFichas').innerHTML = T.notas.map((n, i) => {
    const r = T.resultados[i];
    const cls = i === T.i && !T.passando ? 'atual' : !r ? '' : r.pulou ? 'pulou' : r.primeira ? 'ok' : 'quase';
    return `<li class="${cls}" style="--cor:${COR_DEDO[n.dedo]}" title="${rotuloCurto(n)}"><b>${n.nome}</b><small>${n.dedo}</small></li>`;
  }).join('');
}

// diferença em cents entre o que soa e a nota pedida (corrige erro de oitava do microfone)
function centsAlvo(midi, n) {
  let d = (midi - n.m) * 100;
  if (Math.abs(d) > 900) d -= 1200 * Math.round(d / 1200);
  return d;
}

function passo(id) {
  if (!T || id !== T.quadro) return;
  requestAnimationFrame(() => passo(id));
  const agora = performance.now(), dt = Math.min(0.1, (agora - T.ultimo) / 1000);
  T.ultimo = agora;
  const d = lerMicrofone();
  const det = agora < T.silencioAte ? null : d;
  $('tNivel').style.width = `${Math.min(100, Math.sqrt(mic.nivel / 0.15) * 100)}%`;
  if (T.passando) return;
  const n = T.notas[T.i];

  // depois de um veredito, espera você parar o arco ou mudar a nota antes de ouvir de novo
  if (T.bloqueio) {
    if (!det) { T.bloqueio.silencio += dt; if (T.bloqueio.silencio > 0.12) T.bloqueio = null; }
    else if (Math.abs(det.midi - T.bloqueio.m) * 100 > 40) T.bloqueio = null;
    else T.bloqueio.silencio = 0;
    if (T.bloqueio) return;
  }

  if (!det) { T.leituras = []; T.vistas = 0; return; }
  if (++T.vistas <= ATAQUE) return;
  T.leituras.push(det.midi);
  if (T.leituras.length > ESTAVEL) T.leituras.shift();
  if (T.leituras.length < ESTAVEL) return;
  const max = Math.max(...T.leituras), min = Math.min(...T.leituras);
  if ((max - min) * 100 > ESPALHA) return;
  julgar(n, mediana(T.leituras));
}

function julgar(n, midi) {
  const tol = RIGOR[op.rigor], dif = centsAlvo(midi, n);
  const certo = Math.abs(dif) <= tol;
  T.N.tentativas.push(dif);
  T.julgado = { dif, certo };
  T.bloqueio = { m: midi, silencio: 0 };
  T.leituras = []; T.vistas = 0;

  if (certo) {
    const primeira = T.N.tentativas.length === 1 && !T.N.ouviu;
    T.resultados[T.i] = { primeira, colocacao: T.N.ouviu ? null : T.N.tentativas[0], tentativas: T.N.tentativas.length };
    veredito('ok', primeira ? '✓ Certo de primeira!' : '✓ Certo!', n.off ? 'O dedo caiu no lugar.' : '');
    somAcerto();
    T.passando = true;
    renderFichas();
    setTimeout(proxima, 900);
  } else if (Math.abs(dif) > 100) {
    veredito('erro', `✗ Você tocou ${nomeMidi(midi)}`,
      n.off ? `Era ${n.nome}: ${n.rotulo} na corda ${CORDAS[n.corda].nome}. Confira a corda e o dedo e toque de novo.`
        : `Era ${n.nome}: a corda ${CORDAS[n.corda].nome} solta, sem dedo. Toque de novo.`);
  } else if (n.off === 0) {
    veredito('quase', `✗ Corda ${CORDAS[n.corda].nome} ${dif > 0 ? 'alta' : 'baixa'}`,
      `${dif > 0 ? 'Afrouxe' : 'Aperte'} um pouco o microafinador e toque de novo.`);
  } else {
    const mm = deslocMm(n.off, dif);
    veredito('quase', `✗ ${dif > 0 ? 'Alto' : 'Baixo'}`,
      `O dedo caiu ${fmtMm(mm)} ${dif > 0 ? 'perto demais do cavalete: recue para o lado da pestana' : 'perto demais da pestana: avance para o lado do cavalete'} e toque de novo.`);
  }
  redesenhar();
}

function proxima() {
  if (!T || T.fim) return;
  if (T.i + 1 >= T.notas.length) { terminar(); return; }
  T.i++;
  novaNota();
  redesenhar();
}

$('tOuvir').addEventListener('click', () => {
  if (!T || T.passando) return;
  tocarNota(T.notas[T.i].m, 1.3);
  T.silencioAte = performance.now() + 1700;   // o microfone não conta a nota de exemplo
  T.N.ouviu = true;
});
$('tPular').addEventListener('click', () => {
  if (!T || T.passando) return;
  T.resultados[T.i] = { pulou: true, primeira: false, colocacao: T.N.ouviu ? null : T.N.tentativas[0] ?? null, tentativas: T.N.tentativas.length };
  T.passando = true;
  proxima();
});
$('tParar').addEventListener('click', () => terminar());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('telaTreino').hidden) terminar(); });

// ---------- Relatório ----------
function terminar() {
  if (!T || T.fim) return;
  desligarMicrofone();
  T.quadro++; T.fim = true;
  const tocadas = T.notas.map((n, i) => ({ n, r: T.resultados[i] })).filter(x => x.r);
  const tol = RIGOR[op.rigor];
  const primeira = tocadas.filter(x => x.r.primeira).length;

  if (tocadas.length) {
    const ultimas = loja.ler('ultimas', {});
    ultimas[chaveExercicio()] = { data: Date.now(), primeira, total: tocadas.length };
    loja.gravar('ultimas', ultimas);
  }
  $('rResumo').innerHTML = tocadas.length
    ? `<b>${primeira}</b> de ${tocadas.length} notas certas de primeira${tocadas.length < T.notas.length ? ` (parou na ${tocadas.length}ª de ${T.notas.length})` : ''}.`
    : 'Nenhuma nota tocada.';

  // por tipo de dedo (ex.: "2º dedo alto"): onde ele caiu na primeira vez, em mm
  const grupos = new Map();
  for (const { n, r } of tocadas) {
    if (n.off === 0) continue;
    const g = grupos.get(n.rotulo) || { rotulo: n.rotulo, dedo: n.dedo, off: n.off, cordas: new Set(), mm: [], tolMm: Math.abs(deslocMm(n.off, tol)) };
    g.cordas.add(CORDAS[n.corda].nome);
    if (r.colocacao !== null && r.colocacao !== undefined && Math.abs(r.colocacao) <= 150) g.mm.push(deslocMm(n.off, r.colocacao));
    grupos.set(n.rotulo, g);
  }
  const lado = mm => `${fmtMm(mm)} ${mm < 0 ? 'para a pestana' : 'para o cavalete'}`;
  $('rDedos').innerHTML = [...grupos.values()].sort((a, b) => a.off - b.off).map(g => {
    let texto, cls;
    const med = mediana(g.mm), faixa = g.mm.length ? Math.max(...g.mm) - Math.min(...g.mm) : 0;
    if (med === null) { texto = 'Sem leitura da primeira vez (nota pulada, ouvida antes ou outra nota).'; cls = ''; }
    else if (g.mm.length >= 3 && faixa > g.tolMm * 4) {
      texto = `Cada vez num lugar: caiu de ${lado(Math.min(...g.mm))} até ${lado(Math.max(...g.mm))}. Toque devagar olhando o braço, até a mão decorar.`;
      cls = 'erro';
    } else if (Math.abs(med) <= g.tolMm) { texto = 'Cai no lugar. 👍'; cls = 'ok'; }
    else if (med > 0) { texto = `Cai ${fmtMm(med)} perto demais do cavalete (fica alto). Recue um pouco esse dedo.`; cls = 'quase'; }
    else { texto = `Cai ${fmtMm(med)} perto demais da pestana (fica baixo). Avance um pouco esse dedo.`; cls = 'quase'; }
    return `<li class="${cls}"><span class="bola" style="background:${COR_DEDO[g.dedo]}">${g.dedo}</span>
      <div><b>${g.rotulo}</b> <small>corda${g.cordas.size > 1 ? 's' : ''} ${[...g.cordas].join(', ')} · ${g.mm.length} leitura${g.mm.length === 1 ? '' : 's'}</small><p>${texto}</p></div></li>`;
  }).join('') || '<li>Nenhum dedo para avaliar (só cordas soltas).</li>';

  T.marcas = [];
  tocadas.forEach(({ n, r }, i) => {
    const c = r.colocacao;
    if (n.off === 0 || c === null || c === undefined || Math.abs(c) > 150) return;
    const cor = Math.abs(c) <= tol ? '#5fae55' : Math.abs(c) <= tol * 2.5 ? '#e0a030' : '#c8453c';
    T.marcas.push({ corda: n.corda, off: n.off + c / 100, cor, desvio: ((i * 7) % 5 - 2) * 4 });
  });
  mostrar('telaRelatorio');
}

$('rDeNovo').addEventListener('click', comecar);
$('rVoltar').addEventListener('click', () => { T = null; renderConfig(); mostrar('telaConfig'); });
$('comecar').addEventListener('click', comecar);

// ---------- Desenho ----------
function redesenhar() {
  if (!$('telaConfig').hidden) {
    desenharBraco($('bracoConfig'), { lugares: montarEscala(tomAtual(), op.ext, op.direcao === 'sorteada' ? 'sobe' : op.direcao, op.quarto) });
  }
  if (!$('telaTreino').hidden && T && !T.fim) {
    const n = T.notas[T.i], j = T.julgado;
    const tocado = j && n.off > 0 && Math.abs(j.dif) <= 250 ? { off: n.off + j.dif / 100, ok: j.certo, mm: deslocMm(n.off, j.dif) } : null;
    desenharBraco($('bracoTreino'), { lugares: T.notas, atual: n, tocado });
  }
  if (!$('telaRelatorio').hidden && T) desenharBraco($('bracoRelatorio'), { lugares: T.notas, marcas: T.marcas });
}
addEventListener('resize', redesenhar);

renderConfig();
