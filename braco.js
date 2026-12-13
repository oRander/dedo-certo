// Desenho do braço do violino, em escala real: a distância de cada nota até a pestana segue o tamanho do
// violino escolhido. Visto de cima, com a pestana no alto e o cavalete para baixo; Sol à esquerda.

const COR_DEDO = ['#8a8172', '#c98a2b', '#5f8f55', '#4f7cab', '#a8495c'];   // 0 solta, 1, 2, 3, 4
const SERIF = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, "Segoe UI", sans-serif';
const OFF_MAX = 9.5;   // quanto do braço aparece (em semitons a partir da pestana)

// opts: { lugares: [{corda, off, dedo}], atual, proximo, tocado: {off, ok, mm}, marcas: [{corda, off, cor}] }
function desenharBraco(canvas, opts = {}) {
  const ctx = canvas.getContext('2d'), dpr = devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const yN = 58, yB = H - 14;                                  // pestana e fim do desenho
  const k = (yB - yN) / mmDaPestana(OFF_MAX);                  // pixels por mm
  const yMm = mm => yN + k * mm;
  const yOff = o => yMm(mmDaPestana(o));
  const cx = W / 2 + 18;
  const gN = Math.min(58, (W - 90) / 4.4), gB = gN * 1.18;
  const gap = y => gN + (gB - gN) * (y - yN) / (yB - yN);
  const xCorda = (i, y) => cx + (i - 1.5) * gap(y);
  const meia = y => gap(y) * 2.15;                             // meia largura do espelho

  // espelho de ébano
  const grad = ctx.createLinearGradient(cx - meia(yB), 0, cx + meia(yB), 0);
  grad.addColorStop(0, '#15120f'); grad.addColorStop(0.5, '#2a241e'); grad.addColorStop(1, '#15120f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - meia(yN), yN); ctx.lineTo(cx + meia(yN), yN);
  ctx.lineTo(cx + meia(H), H); ctx.lineTo(cx - meia(H), H); ctx.closePath(); ctx.fill();

  // pestana
  ctx.fillStyle = '#efe6d2';
  ctx.fillRect(cx - meia(yN) - 3, yN - 7, meia(yN) * 2 + 6, 7);

  // régua em mm, à esquerda
  const xR = cx - meia(yB) - 14;
  ctx.strokeStyle = '#a99d88'; ctx.fillStyle = '#7a705f'; ctx.lineWidth = 1;
  ctx.font = `11px ${SANS}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let mm = 0; mm <= mmDaPestana(OFF_MAX); mm += 5) {
    const y = Math.round(yMm(mm)) + 0.5, grande = mm % 10 === 0;
    ctx.beginPath(); ctx.moveTo(xR - (grande ? 8 : 4), y); ctx.lineTo(xR, y); ctx.stroke();
    if (mm % 20 === 0) ctx.fillText(mm ? `${mm}` : '0 mm', xR - 11, y);
  }

  // cordas
  for (let i = 0; i < 4; i++) {
    const ativa = opts.atual && opts.atual.corda === i;
    ctx.strokeStyle = ativa ? '#f4ead6' : '#b2a792';
    ctx.lineWidth = (ativa ? 1 : 0) + 3.2 - i * 0.6;
    ctx.beginPath(); ctx.moveTo(xCorda(i, yN - 7), yN - 7); ctx.lineTo(xCorda(i, H), H); ctx.stroke();
    ctx.fillStyle = ativa ? '#2b2118' : '#6b6152';
    ctx.font = `${ativa ? 700 : 600} 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(CORDAS[i].nome, xCorda(i, yN), 14);
  }

  const posicao = (corda, off) => off === 0 ? { x: xCorda(corda, yN), y: yN - 24 } : { x: xCorda(corda, yOff(off)), y: yOff(off) };

  // fitas: os lugares de todos os dedos do exercício
  const vistos = new Set();
  for (const l of opts.lugares || []) {
    const ch = l.corda + ':' + l.off;
    if (vistos.has(ch)) continue; vistos.add(ch);
    const { x, y } = posicao(l.corda, l.off);
    ctx.fillStyle = COR_DEDO[l.dedo] + 'aa';
    if (l.off === 0) { ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.roundRect(x - 13, y - 3, 26, 6, 3); ctx.fill(); }
  }

  // marcas do relatório: onde o dedo caiu de primeira
  for (const m of opts.marcas || []) {
    const y = yOff(Math.max(0.05, m.off)), x = xCorda(m.corda, y) + (m.desvio || 0);
    ctx.fillStyle = m.cor; ctx.strokeStyle = '#00000055'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // próxima nota
  if (opts.proximo && opts.proximo !== opts.atual) {
    const { x, y } = posicao(opts.proximo.corda, opts.proximo.off);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = '#d9cdb5'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }

  // nota atual: onde o dedo deve cair
  if (opts.atual) {
    const { x, y } = posicao(opts.atual.corda, opts.atual.off);
    ctx.fillStyle = COR_DEDO[opts.atual.dedo];
    ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `700 17px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.atual.dedo), x, y + 1);
  }

  // onde o seu dedo está agora (pela nota ouvida)
  const t = opts.tocado;
  if (opts.atual && t && opts.atual.off > 0 && t.off > 0.15 && t.off < OFF_MAX) {
    const y = yOff(t.off), x = xCorda(opts.atual.corda, y);
    ctx.strokeStyle = t.ok ? '#7fd06f' : '#f0b13c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x + 26, y); ctx.stroke(); ctx.lineCap = 'butt';
    if (!t.ok) {
      const yAlvo = yOff(opts.atual.off);
      ctx.strokeStyle = '#f0b13c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 32, y); ctx.lineTo(x + 32, yAlvo); ctx.stroke();
      const txt = `${Math.abs(t.mm).toFixed(1).replace('.', ',')} mm`;
      ctx.font = `700 13px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(txt).width, ym = (y + yAlvo) / 2;
      ctx.fillStyle = '#f0b13c'; ctx.beginPath(); ctx.roundRect(x + 36, ym - 10, w + 10, 20, 6); ctx.fill();
      ctx.fillStyle = '#1d1915'; ctx.fillText(txt, x + 41, ym + 1);
    }
  }

  // nomes das pontas
  ctx.fillStyle = '#7a705f'; ctx.font = `11px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('pestana', cx + meia(yN) + 8, yN - 4);
  ctx.textAlign = 'right';
  ctx.fillText('cavalete ↓', xR, H - 4);
}
