// Small Turkish intent classifier. Synthetic examples only. No telemetry or user training data.
const samples = {
  information: [
    'sınav sonuçları açıklandı sonuçlara okul sisteminden ulaşabilirsiniz',
    'gezi fotoğrafları yayınlandı etkinliğimiz tamamlandı katılanlara teşekkürler',
    'toplantı notları ektedir bilgilerinize sunarız',
    'ödeme alındı işleminiz tamamlandı teşekkür ederiz',
    'bilginize velilerimiz için bülten yayınlandı herhangi bir işlem gerekmiyor',
  ],
  request: [
    'sınav sorularını çözünüz ödev teslim edin materyalleri hazırlayın',
    'yarın yapılacak toplantıya katılmanızı rica ederiz',
    'izin formunu imzalayın gezi ücretini yatırınız',
    'sınavı yapılacaktır sınıfta değerlendirilecek',
    'ödemeyi tamamlayın getiriniz doldurunuz teslim tarihi',
  ],
};
function vector(s: string) {
  return new Set((s.toLocaleLowerCase('tr').match(/[a-zçğıöşü]{3,}/g) || []).map((w) => w.slice(0, 6)));
}
const training = Object.entries(samples).flatMap(([label, rows]) =>
  rows.map((s) => ({ label, words: vector(s) })),
);
const vocabulary = new Set(training.flatMap((d) => [...d.words]));
const weights = new Map(
  [...vocabulary].map((token) => [
    token,
    Math.log((training.length + 1) / (training.filter((d) => d.words.has(token)).length + 1)) + 1,
  ]),
);
function norm(words: Set<string>) {
  return Math.sqrt([...words].reduce((sum, k) => sum + (weights.get(k) || 0) ** 2, 0));
}
export function inferIntent(text: string) {
  const input = vector(text);
  const scored = training
    .map(({ label, words }) => {
      const overlap = [...words].filter((k) => input.has(k));
      const score = norm(new Set(overlap)) ** 2 / (norm(input) * norm(words) || 1);
      return { label, score, overlap: overlap.length };
    })
    .sort((a, b) => b.score - a.score);
  const best = scored[0],
    other = scored.find((r) => r.label !== best.label)!;
  return best.overlap >= 2 && best.score >= 0.44 && best.score - other.score >= 0.15
    ? best.label
    : 'unknown';
}
