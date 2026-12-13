// Microfone, detecção da nota tocada e som de referência.

let audio = null;
function obterAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

// ruido: nível do fundo (silêncio), acompanhado sem parar; limiar: a partir de onde o som conta como nota
const mic = { ligado: false, stream: null, analisador: null, buf: null, ultimos: [], ruido: 0.002, nivel: 0, limiar: 0.003,
  fMin: 196 * 0.9, fMax: 1100 };

async function ligarMicrofone() {
  if (mic.ligado) return true;
  const a = obterAudio();
  try {
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (err) {
    console.error(err);
    return false;
  }
  const fonte = a.createMediaStreamSource(mic.stream);
  mic.analisador = a.createAnalyser();
  mic.analisador.fftSize = 4096;
  fonte.connect(mic.analisador);
  mic.buf = new Float32Array(mic.analisador.fftSize);
  Object.assign(mic, { ligado: true, ultimos: [], ruido: 0.002 });
  return true;
}

function desligarMicrofone() {
  mic.stream?.getTracks().forEach(t => t.stop());
  Object.assign(mic, { ligado: false, stream: null, analisador: null });
}

// Nota tocada agora: { midi (com fração), forca } ou null
function lerMicrofone() {
  if (!mic.ligado) return null;
  mic.analisador.getFloatTimeDomainData(mic.buf);
  // ruído de fundo: cai rápido para o mínimo e só sobe (devagar) quando não há nota soando. Assim uma nota
  // segurada por muito tempo, enquanto você procura o lugar do dedo, não vira "ruído".
  let s = 0;
  for (let i = 0; i < mic.buf.length; i++) s += mic.buf[i] * mic.buf[i];
  mic.nivel = Math.sqrt(s / mic.buf.length);
  if (mic.nivel < mic.ruido) mic.ruido = mic.nivel;
  mic.limiar = Math.max(0.0004, mic.ruido * 3);
  const f = detectarFrequencia(mic.buf, audio.sampleRate, mic.fMin, mic.fMax, mic.limiar);
  if (!f) {
    mic.ruido += (mic.nivel - mic.ruido) * 0.0015;
    mic.ultimos = []; return null;
  }
  const m = 69 + 12 * Math.log2(f.freq / 440);
  mic.ultimos.push(m); if (mic.ultimos.length > 3) mic.ultimos.shift();
  const med = [...mic.ultimos].sort((a, b) => a - b)[Math.floor(mic.ultimos.length / 2)];
  return { midi: med, forca: f.rms };
}

// Frequência fundamental pela função de diferença normalizada (NSDF, método de McLeod), só nos atrasos que
// cabem na extensão do violino.
function detectarFrequencia(buf, taxa, fMin, fMax, limiar = 0.008) {
  const fator = Math.max(1, Math.min(4, Math.floor(taxa / (fMax * 20))));
  const n = Math.floor(buf.length / fator), x = new Float32Array(n);
  let rms = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < fator; k++) s += buf[i * fator + k];
    x[i] = s / fator; rms += x[i] * x[i];
  }
  rms = Math.sqrt(rms / n);
  if (rms < limiar) return null;
  const tx = taxa / fator;
  const lagMin = Math.max(2, Math.floor(tx / fMax)), lagMax = Math.min(Math.floor(n / 2) - 2, Math.ceil(tx / fMin));
  const W = n - lagMax - 2;
  const nsdf = new Float32Array(lagMax + 2);
  for (let lag = lagMin - 1; lag <= lagMax + 1; lag++) {
    let ac = 0, en = 0;
    for (let j = 0; j < W; j++) { const a = x[j], b = x[j + lag]; ac += a * b; en += a * a + b * b; }
    nsdf[lag] = en ? 2 * ac / en : 0;
  }
  let maior = 0;
  const picos = [];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    if (nsdf[lag] > 0 && nsdf[lag] >= nsdf[lag - 1] && nsdf[lag] > nsdf[lag + 1]) {
      picos.push(lag); maior = Math.max(maior, nsdf[lag]);
    }
  }
  if (maior < 0.7) return null;
  const pos = picos.find(l => nsdf[l] >= 0.9 * maior);
  const a = nsdf[pos - 1], b = nsdf[pos], c = nsdf[pos + 1], den = a - 2 * b + c;
  const ajuste = den ? 0.5 * (a - c) / den : 0;
  return { freq: tx / (pos + ajuste), rms };
}

const freqMidi = m => 440 * 2 ** ((m - 69) / 12);

// Som de corda friccionada (dente de serra filtrado, com ataque suave e vibrato leve)
function tocarNota(midi, dur = 1.3, vol = 0.12) {
  const a = obterAudio(), t = a.currentTime + 0.02;
  const osc = a.createOscillator(), filtro = a.createBiquadFilter(), g = a.createGain();
  const vib = a.createOscillator(), vibG = a.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = freqMidi(midi);
  vib.frequency.value = 5.5; vibG.gain.value = freqMidi(midi) * 0.004;
  vib.connect(vibG).connect(osc.frequency);
  filtro.type = 'lowpass'; filtro.frequency.value = Math.min(5000, freqMidi(midi) * 5); filtro.Q.value = 0.7;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.08);
  g.gain.setValueAtTime(vol, t + dur - 0.2);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(filtro).connect(g).connect(a.destination);
  osc.start(t); vib.start(t); osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
}

function somAcerto() {
  const a = obterAudio(), t = a.currentTime + 0.01;
  [1318.5, 1760].forEach((f, i) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.07);
    g.gain.linearRampToValueAtTime(0.06, t + i * 0.07 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.25);
    o.connect(g).connect(a.destination);
    o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.3);
  });
}
