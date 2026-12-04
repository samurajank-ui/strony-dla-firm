// Instrukcja w panelu (skrót). Pełna wersja: docs/INSTRUKCJA.md.
export const POMOC = `
<div class="k"><h2>Tydzień w 15 minut</h2><ol>
<li><b>Pulpit</b>: czerwone kafelki to rzeczy na dziś.</li>
<li><b>Firmy → Follow-up</b>: wyślij przypomnienia (jedno na firmę).</li>
<li><b>Firmy → Nowy</b>: wybierz 3–5 firm z najwyższym wynikiem, wybierz kanał, „Kopiuj” lub „Otwórz…”, wyślij, kliknij „Wysłałem”.</li>
<li><b>Odpowiedzi</b>: „Zgoda” → wyślij wiadomość z demo → „Wysłałem demo”. „Nie” → „Odmowa” (dane znikają same).</li>
<li><b>Więcej → Zmiany</b>: zatwierdź lub odrzuć.</li>
<li><b>Płatności</b>: oznacz wpłaty z banku jako „Zapłacone”.</li></ol></div>
<div class="k"><h2>Zasady, których pilnujesz Ty</h2><ul>
<li>Pierwsza wiadomość to <b>tylko pytanie o zgodę</b>. Panel nie pokaże ceny ani linku przed zgodą.</li>
<li>Nigdy nie wysyłaj tej samej wiadomości do wielu firm naraz. Jedna firma = jedno kliknięcie.</li>
<li>Nie pisz na Facebooku lub Instagramie z automatów. Tylko ręcznie, z własnego konta.</li>
<li>Prośba „proszę usunąć moje dane” → w karcie firmy „Usuń dane firmy”.</li></ul></div>
<div class="k"><h2>Nowy klient</h2><ol>
<li>W karcie firmy (status Zgoda / Demo wysłane) rozwiń „Zostaje klientem”, uzupełnij i zapisz.</li>
<li>Podpiszcie umowę (wzór: docs/prawne/umowa.md). Wystarczy e-mail z akceptacją lub podpis na miejscu.</li>
<li>W karcie klienta „Kopiuj wiadomość z linkiem” i wyślij klientowi formularz.</li>
<li>Gdy klient wypełni formularz, dostaniesz powiadomienie. W „Zmiany” zobacz podgląd i kliknij „Publikuj”.</li></ol></div>
<div class="k"><h2>Powiadomienia (ntfy)</h2><p>„AWARIA” → otwórz stronę klienta. Jeśli nie działa: Więcej → Strony → „Sprawdź teraz”. Jeśli nadal: sprawdź status Cloudflare (cloudflarestatus.com) i domenę klienta (czy opłacona). „Domena wygasa” → przypomnij klientowi lub opłać odnowienie. „Limit kwartału” → zobacz poniżej.</p></div>
<div class="k"><h2>Limit przychodu</h2><p>Działalność nierejestrowana: przychód należny w kwartale nie może przekroczyć 225% minimalnego wynagrodzenia. Księgowy nie wystawi rachunku ponad limit i wyśle alarm. Po przekroczeniu limitu masz 7 dni na rejestrację firmy w CEIDG. Wtedy porozmawiaj z księgowym lub doradcą (a jeśli masz poniżej 18 lat, z rodzicem).</p></div>
<div class="k"><h2>Gdy coś nie działa</h2><ul><li>Więcej → Dziennik: czerwone wpisy mówią, co się stało.</li><li>Więcej → Boty: czerwone „brak …” to brakujący sekret (instrukcja: docs/INSTRUKCJA.md).</li><li>Panel się nie otwiera: sprawdź, czy Worker działa w panelu Cloudflare (Workers &amp; Pages).</li></ul></div>
`;
