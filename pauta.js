// Uma nota na pauta (clave de sol), em SVG, com o acidente escrito na frente da nota.

function pautaSvg(nota) {
  const letra = Object.keys(PT).find(k => nota.nome.startsWith(PT[k]));
  const alt = (nota.nome.match(/♯/g) || []).length - (nota.nome.match(/♭/g) || []).length;
  const natural = nota.m - alt;
  const oitava = Math.floor(natural / 12) - 1;
  const passo = oitava * 7 + LETRAS.indexOf(letra) - (4 * 7 + 2);   // 0 = Mi4, a linha de baixo

  const G = 14, W = 220, H = 150, base = 100;                         // distância entre linhas e linha de baixo
  const y = p => base - p * G / 2;
  const xNota = 140;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="pauta" role="img" aria-label="${nota.nome} na pauta">`;
  for (let i = 0; i < 5; i++) s += `<line x1="8" x2="${W - 8}" y1="${y(i * 2)}" y2="${y(i * 2)}" />`;
  s += `<text x="14" y="${y(2) + 25}" class="clave">𝄞</text>`;
  // linhas suplementares
  for (let p = -2; p >= passo; p -= 2) s += `<line class="sup" x1="${xNota - 17}" x2="${xNota + 17}" y1="${y(p)}" y2="${y(p)}" />`;
  for (let p = 10; p <= passo; p += 2) s += `<line class="sup" x1="${xNota - 17}" x2="${xNota + 17}" y1="${y(p)}" y2="${y(p)}" />`;
  if (alt) s += `<text x="${xNota - 30}" y="${y(passo) + 9}" class="acidente">${alt > 0 ? '♯' : '♭'}</text>`;
  s += `<ellipse cx="${xNota}" cy="${y(passo)}" rx="10" ry="7" transform="rotate(-20 ${xNota} ${y(passo)})" class="cabeca" />`;
  s += `<ellipse cx="${xNota}" cy="${y(passo)}" rx="5" ry="3" transform="rotate(40 ${xNota} ${y(passo)})" class="furo" />`;
  return s + '</svg>';
}
