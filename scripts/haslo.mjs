// Generuje skrót hasła do panelu (sekret PANEL_HASLO_HASH) i losowy SESJA_SEKRET.
// Użycie: node scripts/haslo.mjs "twoje-długie-hasło"
import { hashHasla, losowyToken } from '../src/lib/auth.js';
const haslo = process.argv[2];
if (!haslo || haslo.length < 12) { console.error('Podaj hasło (min. 12 znaków).'); process.exit(1); }
console.log('PANEL_HASLO_HASH=' + await hashHasla(haslo));
console.log('SESJA_SEKRET=' + losowyToken(32));
