// E-maile transakcyjne do KLIENTÓW (przypomnienia o płatności, potwierdzenia) przez Resend.
// Nigdy nie służy do wysyłki do firm, które nie są klientami – to wymusza wyslijDoKlienta().
export async function wyslijDoKlienta(env, klient, { temat, tekst, odpowiedzDo }) {
  if (!klient?.id || !klient.email) throw new Error('E-mail tylko do zapisanego klienta z adresem.');
  if (!env.RESEND_KEY || !env.EMAIL_OD) return { wyslano: false, powod: 'brak konfiguracji e-mail' };
  const fetchFn = env.fetch ?? fetch;
  const r = await fetchFn('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_OD, to: [klient.email], subject: temat, text: tekst, reply_to: odpowiedzDo || undefined }),
  });
  if (!r.ok) return { wyslano: false, powod: `Resend ${r.status}` };
  return { wyslano: true };
}
