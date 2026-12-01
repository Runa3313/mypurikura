
const FAMILIES = ['Hachi Maru Pop', 'Rubik Bubbles', 'Pacifico', 'Audiowide', 'Mochiy Pop One', 'Yusei Magic', 'Coiny', 'Fredoka'];
const SAMPLE = 'BESTIES FOREVER GIRLS NIGHT MY GIRLS SO CUTE SLAY SWEET MEMORIES PRETTY だいすき盛れた MY PURIKURA まいぷり♡ 最強ギャルズッ友まぢらぶ姫あげぽよ天使らぶりーずっといっしょチョー盛れかわいすぎバイブスぴーすマジ天使ふわふわぎゅーきらきら LOVE U OMG BFF XOXO 0123456789.!?&';
export async function loadFonts(extra = '') {
  if (!document.fonts) return;
  const txt = SAMPLE + extra;
  await Promise.race([
    Promise.all(FAMILIES.map((f) => document.fonts.load(`${f === 'Fredoka' ? '700 ' : ''}40px "${f}"`, txt).catch(() => []))),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
}
