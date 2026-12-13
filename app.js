// Dedo Certo: escala com alvo. Para cada nota, o braço mostra onde o dedo deve cair; o microfone ouve a nota
// e mostra onde o dedo está, em milímetros. A nota passa quando fica afinada pelo tempo pedido.

const $ = id => document.getElementById(id);
const loja = {
  ler(k, padrao) { try { const v = localStorage.getItem('dedo-' + k); return v === null ? padrao : JSON.parse(v); } catch { return padrao; } },
  gravar(k, v) { try { localStorage.setItem('dedo-' + k, JSON.stringify(v)); } catch {} },
};

const RIGOR = {
  leve:     { tol: 25, segura: 0.4 },
  normal:   { tol: 15, segura: 0.5 },
  exigente: { tol: 8,  segura: 0.7 },
};

const op = Object.assign({ tom: 'D', ext: '1', direcao: 'sobeDesce', rigor: 'normal', tamanho: '4/4', quarto: false }, loja.ler('opcoes', {}));
const salvar = () => loja.gravar('opcoes', op);
const tomAtual = () => TONALIDADES.find(t => t.id === op.tom) || TONALIDADES[0];
const chaveExercicio = () => `${op.tom}|${op.ext}|${op.direcao}|${op.quarto ? 4 : 0}`;
const fmtMm = mm => `${Math.abs(mm).toFixed(1).replace('.', ',')} mm`;
const mediana = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const rotuloCurto = n => n.off === 0 ? `corda ${CORDAS[n.corda].nome} solta` : `${n.rotulo} na corda ${CORDAS[n.corda].nome}`;

function mostrar(tela) {
  for (const id of ['telaConfig', 'telaTreino', 'telaRelatorio']) $(id).hidden = id !== tela;
  redesenhar();
}

// ---------- Configuração ----------
function renderConfig() {
  comprimento = TAMANHOS[op.tamanho];
  $('tom').innerHTML = TONALIDADES.map(t => `<option value="${t.id}">${nomeTom(t)}</option>`).join('');
  $('tom').value = op.tom;
  const exts = extensoes(tomAtual());
  if (!exts.some(e => e.id === op.ext)) op.ext = '1';
  $('ext').innerHTML = exts.map(e => `<option value="${e.id}">${e.nome}</option>`).join('');
  $('ext').value = op.ext;
  $('direcao').value = op.direcao; $('rigor').value = op.rigor; $('tamanho').value = op.tamanho; $('quarto').checked = op.quarto;

  const notas = montarEscala(tomAtual(), op.ext, op.direcao, op.quarto);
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
  const notas = montarEscala(tomAtual(), op.ext, op.direcao, op.quarto);
  T = { notas, i: 0, resultados: [], quadro: (T?.quadro || 0) + 1, ultimo: performance.now(), silencioAte: 0, det: null, feito: false };
  $('tEscala').textContent = `${nomeTom(tomAtual())} · ${notas.length} notas`;
  mostrar('telaTreino');
  novaNota();
  passo(T.quadro);
}

function novaNota() {
  T.A = { inicio: null, amostras: [], vistas: 0, segurando: 0, fora: 0, silencio: 0, dentro: [], ouviu: false };
  T.feito = false;
  const n = T.notas[T.i];
  $('tNota').textContent = n.nome;
  $('tNota').style.color = COR_DEDO[n.dedo];
  $('tDedo').textContent = n.off === 0 ? `corda ${CORDAS[n.corda].nome} solta` : `${n.rotulo} · corda ${CORDAS[n.corda].nome}`;
  $('tLeitura').textContent = 'Toque a nota com o arco e segure.';
  $('tLeitura').className = 'leitura';
  renderFichas();
}

function renderFichas() {
  $('tFichas').innerHTML = T.notas.map((n, i) => {
    const r = T.resultados[i];
    const cls = i === T.i && !T.feito ? 'atual' : !r ? '' : !r.acertou ? 'pulou' : r.primeira ? 'ok' : 'quase';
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
  T.det = agora < T.silencioAte ? null : d;
  $('tNivel').style.width = `${Math.min(100, Math.sqrt(mic.nivel / 0.15) * 100)}%`;
  const n = T.notas[T.i], A = T.A, rig = RIGOR[op.rigor];
  if (n && !T.feito) {
    if (T.det) {
      const dif = centsAlvo(T.det.midi, n);
      if (A.inicio === null) A.inicio = agora;
      A.silencio = 0;
      // onde o dedo caiu: as primeiras leituras perto do alvo (até 1,5 semitom), depois do ataque do arco
      if (Math.abs(dif) <= 150 && A.amostras.length < 8) { if (++A.vistas > 3) A.amostras.push(dif); }
      if (Math.abs(dif) <= rig.tol) { A.segurando += dt; A.fora = 0; A.dentro.push(dif); }
      else { A.fora += dt; if (A.fora > 0.15) A.segurando = Math.max(0, A.segurando - dt * 2); }
      if (A.segurando >= rig.segura) concluir(true);
    } else if (agora >= T.silencioAte) {
      A.silencio += dt;
      if (A.silencio > 0.25) A.segurando = 0;    // a nota tem que ser contínua
    }
  }
  if (T && id === T.quadro) desenharTreino();
}

function concluir(acertou) {
  const n = T.notas[T.i], A = T.A, rig = RIGOR[op.rigor];
  const colocacao = mediana(A.amostras);
  const primeira = acertou && colocacao !== null && Math.abs(colocacao) <= rig.tol && !A.ouviu;
  T.resultados.push({ acertou, colocacao, primeira, ouviu: A.ouviu });
  T.feito = true;
  const el = $('tLeitura');
  if (acertou) {
    if (primeira) { el.textContent = 'Certo de primeira!'; el.className = 'leitura ok'; }
    else if (colocacao !== null && n.off > 0) {
      const mm = deslocMm(n.off, colocacao);
      el.textContent = `Certo. O dedo caiu ${fmtMm(mm)} ${mm > 0 ? 'perto demais do cavalete' : 'perto demais da pestana'} e você corrigiu.`;
      el.className = 'leitura quase';
    } else { el.textContent = 'Certo.'; el.className = 'leitura quase'; }
    somAcerto();
  } else { el.textContent = 'Pulada.'; el.className = 'leitura'; }
  renderFichas();
  setTimeout(() => {
    if (!T || !T.feito) return;
    if (T.i + 1 >= T.notas.length) terminar();
    else { T.i++; novaNota(); }
  }, 750);
}

function desenharTreino() {
  const n = T.notas[T.i], A = T.A, rig = RIGOR[op.rigor];
  const dif = T.det && n ? centsAlvo(T.det.midi, n) : null;

  $('tFaixa').style.left = `${50 - rig.tol}%`; $('tFaixa').style.width = `${rig.tol * 2}%`;
  const ag = $('tAgulha');
  ag.hidden = dif === null;
  if (dif !== null) {
    ag.style.left = `${50 + Math.max(-50, Math.min(50, dif))}%`;
    ag.classList.toggle('ok', Math.abs(dif) <= rig.tol);
  }
  $('tSegura').style.width = `${Math.min(100, (A?.segurando || 0) / rig.segura * 100)}%`;

  if (!T.feito && n) {
    const el = $('tLeitura');
    if (dif === null) {
      if (A.inicio !== null && A.silencio > 0.25) { el.textContent = 'Segure a nota sem parar o arco.'; el.className = 'leitura'; }
    } else if (Math.abs(dif) <= rig.tol) {
      el.textContent = 'No lugar! Segure…'; el.className = 'leitura ok';
    } else if (n.off === 0) {
      el.textContent = Math.abs(dif) > 100 ? `Você tocou ${nomeMidi(T.det.midi)}. Toque a corda ${CORDAS[n.corda].nome} solta, sem dedo.`
        : `A corda ${CORDAS[n.corda].nome} está ${dif > 0 ? 'alta: afrouxe' : 'baixa: aperte'} um pouco no microafinador.`;
      el.className = 'leitura quase';
    } else {
      const mm = deslocMm(n.off, dif);
      const onde = dif > 0 ? `Recue o dedo ${fmtMm(mm)}, para o lado da pestana.` : `Avance o dedo ${fmtMm(mm)}, para o lado do cavalete.`;
      el.textContent = Math.abs(dif) > 100 ? `Você tocou ${nomeMidi(T.det.midi)}. ${onde}` : onde;
      el.className = 'leitura ' + (Math.abs(dif) > 100 ? 'erro' : 'quase');
    }
  }

  const tocado = dif !== null && n && n.off > 0 && Math.abs(dif) <= 250
    ? { off: n.off + dif / 100, ok: Math.abs(dif) <= rig.tol, mm: deslocMm(n.off, dif) } : null;
  desenharBraco($('bracoTreino'), { lugares: T.notas, atual: T.feito ? null : n, proximo: T.notas[T.i + 1], tocado });
}

$('tOuvir').addEventListener('click', () => {
  if (!T || T.feito) return;
  const n = T.notas[T.i];
  tocarNota(n.m, 1.3);
  T.silencioAte = performance.now() + 1700;   // o microfone não conta a nota de exemplo
  T.A.ouviu = true; T.A.segurando = 0;
});
$('tPular').addEventListener('click', () => { if (T && !T.feito) concluir(false); });
$('tParar').addEventListener('click', () => terminar());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('telaTreino').hidden) terminar(); });

// ---------- Relatório ----------
function terminar() {
  if (!T) return;
  desligarMicrofone();
  T.quadro++;
  const R = T.resultados, tocadas = T.notas.slice(0, R.length);
  const rig = RIGOR[op.rigor];
  const acertos = R.filter(r => r.acertou).length, primeira = R.filter(r => r.primeira).length;

  if (R.length) {
    const ultimas = loja.ler('ultimas', {});
    ultimas[chaveExercicio()] = { data: Date.now(), primeira, total: R.length };
    loja.gravar('ultimas', ultimas);
  }
  $('rResumo').innerHTML = R.length
    ? `<b>${primeira}</b> de ${R.length} notas certas de primeira · ${acertos} acertadas no total${R.length < T.notas.length ? ` (parou na ${R.length}ª de ${T.notas.length})` : ''}.`
    : 'Nenhuma nota tocada.';

  // agrupa por tipo de dedo (ex.: "2º dedo alto"), com a distância em mm de onde ele caiu de primeira
  const grupos = new Map();
  tocadas.forEach((n, i) => {
    if (n.off === 0) return;
    const g = grupos.get(n.rotulo) || { rotulo: n.rotulo, dedo: n.dedo, off: n.off, cordas: new Set(), mm: [], tolMm: Math.abs(deslocMm(n.off, rig.tol)) };
    g.cordas.add(CORDAS[n.corda].nome);
    const c = R[i].colocacao;
    if (c !== null && !R[i].ouviu) g.mm.push(deslocMm(n.off, c));
    grupos.set(n.rotulo, g);
  });
  const lista = [...grupos.values()].sort((a, b) => a.off - b.off);
  $('rDedos').innerHTML = lista.map(g => {
    let veredito, cls;
    const med = mediana(g.mm), faixa = g.mm.length ? Math.max(...g.mm) - Math.min(...g.mm) : 0;
    if (med === null) { veredito = 'Sem leitura de primeira (nota pulada ou ouvida antes).'; cls = ''; }
    else if (g.mm.length >= 3 && faixa > g.tolMm * 4) {
      const lado = mm => Math.abs(mm) < 0.05 ? 'no lugar' : `${fmtMm(mm)} ${mm < 0 ? 'para a pestana' : 'para o cavalete'}`;
      veredito = `Cada vez num lugar: caiu de ${lado(Math.min(...g.mm))} até ${lado(Math.max(...g.mm))}. Toque devagar olhando a fita, até a mão decorar.`;
      cls = 'erro';
    } else if (Math.abs(med) <= g.tolMm) { veredito = 'Cai no lugar. 👍'; cls = 'ok'; }
    else if (med > 0) { veredito = `Cai ${fmtMm(med)} perto demais do cavalete (fica alto). Recue um pouco esse dedo.`; cls = 'quase'; }
    else { veredito = `Cai ${fmtMm(med)} perto demais da pestana (fica baixo). Avance um pouco esse dedo.`; cls = 'quase'; }
    return `<li class="${cls}"><span class="bola" style="background:${COR_DEDO[g.dedo]}">${g.dedo}</span>
      <div><b>${g.rotulo}</b> <small>corda${g.cordas.size > 1 ? 's' : ''} ${[...g.cordas].join(', ')} · ${g.mm.length} leitura${g.mm.length === 1 ? '' : 's'}</small><p>${veredito}</p></div></li>`;
  }).join('') || '<li>Nenhum dedo para avaliar (só cordas soltas).</li>';

  // pontos no braço: onde o dedo caiu de primeira em cada nota
  T.marcas = [];
  tocadas.forEach((n, i) => {
    const c = R[i].colocacao;
    if (n.off === 0 || c === null || R[i].ouviu) return;
    const cor = Math.abs(c) <= rig.tol ? '#5fae55' : Math.abs(c) <= rig.tol * 2.5 ? '#e0a030' : '#c8453c';
    T.marcas.push({ corda: n.corda, off: n.off + c / 100, cor, desvio: ((i * 7) % 5 - 2) * 4 });
  });
  T.fim = true;
  mostrar('telaRelatorio');
}

$('rDeNovo').addEventListener('click', comecar);
$('rVoltar').addEventListener('click', () => { T = null; renderConfig(); mostrar('telaConfig'); });
$('comecar').addEventListener('click', comecar);

// ---------- Desenho ----------
function redesenhar() {
  if (!$('telaConfig').hidden) desenharBraco($('bracoConfig'), { lugares: montarEscala(tomAtual(), op.ext, op.direcao, op.quarto) });
  if (!$('telaRelatorio').hidden && T) desenharBraco($('bracoRelatorio'), { lugares: T.notas, marcas: T.marcas });
}
addEventListener('resize', redesenhar);

renderConfig();
