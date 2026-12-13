// Teoria e dedilhação do violino na 1ª posição.

const CORDAS = [
  { nome: 'Sol', m: 55 },
  { nome: 'Ré', m: 62 },
  { nome: 'Lá', m: 69 },
  { nome: 'Mi', m: 76 },
];
const NOTA_MAX = 76 + 7;   // Si no 4º dedo da corda Mi: o fim da 1ª posição

const LETRAS = 'CDEFGAB';
const PC_LETRA = [0, 2, 4, 5, 7, 9, 11];
const PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const MODOS = {
  maior: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 11],   // menor harmônica
};

// Tonalidades na ordem em que costumam ser estudadas no violino
const TONALIDADES = [
  { id: 'D', letra: 'D', alt: 0, modo: 'maior' },
  { id: 'G', letra: 'G', alt: 0, modo: 'maior' },
  { id: 'A', letra: 'A', alt: 0, modo: 'maior' },
  { id: 'C', letra: 'C', alt: 0, modo: 'maior' },
  { id: 'F', letra: 'F', alt: 0, modo: 'maior' },
  { id: 'Bb', letra: 'B', alt: -1, modo: 'maior' },
  { id: 'E', letra: 'E', alt: 0, modo: 'maior' },
  { id: 'Eb', letra: 'E', alt: -1, modo: 'maior' },
  { id: 'am', letra: 'A', alt: 0, modo: 'menor' },
  { id: 'em', letra: 'E', alt: 0, modo: 'menor' },
  { id: 'dm', letra: 'D', alt: 0, modo: 'menor' },
  { id: 'gm', letra: 'G', alt: 0, modo: 'menor' },
  { id: 'bm', letra: 'B', alt: 0, modo: 'menor' },
  { id: 'cm', letra: 'C', alt: 0, modo: 'menor' },
];

const sinal = alt => alt > 0 ? '♯'.repeat(alt) : '♭'.repeat(-alt);
const nomeTom = t => `${PT[t.letra]}${sinal(t.alt)} ${t.modo === 'maior' ? 'maior' : 'menor harmônica'}`;
const NOMES_PC = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Si♭', 'Si'];
const nomeMidi = m => NOMES_PC[((Math.round(m) % 12) + 12) % 12];

// O que cada distância da corda solta (em semitons) é, na 1ª posição
const DEDOS = [
  { dedo: 0, rotulo: 'corda solta' },
  { dedo: 1, rotulo: '1º dedo baixo' },
  { dedo: 1, rotulo: '1º dedo' },
  { dedo: 2, rotulo: '2º dedo baixo' },
  { dedo: 2, rotulo: '2º dedo alto' },
  { dedo: 3, rotulo: '3º dedo' },
  { dedo: 3, rotulo: '3º dedo alto' },
  { dedo: 4, rotulo: '4º dedo' },
];

// Corda e dedo de uma nota. Usa a corda mais aguda que alcança a nota (corda solta em vez de 4º dedo),
// a não ser que "quarto" peça o 4º dedo no lugar das cordas soltas Ré, Lá e Mi. A 6 semitons da corda solta,
// a nota escrita com bemol (Lá♭ na corda Ré) é o 4º dedo baixo; com sustenido (Sol♯), o 3º dedo alto.
function dedilhar(m, quarto = false, bemol = false) {
  for (let i = CORDAS.length - 1; i >= 0; i--) {
    const off = m - CORDAS[i].m;
    if (off < 0 || off > 7) continue;
    if (quarto && off === 0 && i > 0) return { corda: i - 1, off: 7, ...DEDOS[7] };
    if (off === 6 && bemol) return { corda: i, off, dedo: 4, rotulo: '4º dedo baixo' };
    return { corda: i, off, ...DEDOS[off] };
  }
  return null;
}

function escalaDe(tom) {
  const pcTonica = (PC_LETRA[LETRAS.indexOf(tom.letra)] + tom.alt + 12) % 12;
  const inter = MODOS[tom.modo];
  const graus = inter.map((iv, k) => {
    const letra = LETRAS[(LETRAS.indexOf(tom.letra) + k) % 7];
    const pc = (pcTonica + iv) % 12;
    let alt = pc - PC_LETRA[LETRAS.indexOf(letra)];
    if (alt > 6) alt -= 12; if (alt < -6) alt += 12;
    return { pc, nome: PT[letra] + sinal(alt) };
  });
  return { pcTonica, graus };
}

// Extensões possíveis na 1ª posição para uma tonalidade
function extensoes(tom) {
  const { pcTonica } = escalaDe(tom);
  const t0 = 55 + ((pcTonica - 55) % 12 + 12) % 12;
  const ops = [{ id: '1', nome: '1 oitava' }];
  if (t0 + 24 <= NOTA_MAX) ops.push({ id: '2', nome: '2 oitavas' });
  ops.push({ id: 'toda', nome: 'Toda a 1ª posição (Sol grave ao Si agudo)' });
  return ops;
}

// Lista de notas do exercício
function montarEscala(tom, ext, direcao, quarto) {
  const { pcTonica, graus } = escalaDe(tom);
  const t0 = 55 + ((pcTonica - 55) % 12 + 12) % 12;
  let de = t0, ate = t0 + 12;
  if (ext === '2') ate = t0 + 24;
  if (ext === 'toda') { de = 55; ate = NOTA_MAX; }
  const notas = [];
  for (let m = de; m <= ate; m++) {
    const g = graus.find(g => g.pc === ((m % 12) + 12) % 12);
    if (!g) continue;
    const d = dedilhar(m, quarto, g.nome.includes('♭'));
    if (d) notas.push({ m, nome: g.nome, ...d });
  }
  if (direcao === 'sobeDesce') notas.push(...notas.slice(0, -1).reverse());
  if (direcao === 'desce') notas.reverse();
  return notas;
}

// ---------- Geometria do braço ----------
// Comprimento vibrante da corda (da pestana ao cavalete) de cada tamanho de violino, em mm (valores típicos).
// A nota a "o" semitons da corda solta fica a L·(1 − 2^(−o/12)) da pestana.
const TAMANHOS = { '4/4': 328, '3/4': 307, '1/2': 285, '1/4': 260 };
let comprimento = TAMANHOS['4/4'];
const mmDaPestana = o => comprimento * (1 - 2 ** (-o / 12));
const deslocMm = (off, cents) => mmDaPestana(off + cents / 100) - mmDaPestana(off);
