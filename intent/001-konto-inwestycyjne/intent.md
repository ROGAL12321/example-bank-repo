# Intent: Konto inwestycyjne z odsetkami naliczanymi dziennie (5% rocznie)
Autor: Analityk systemowy (na podstawie notatki biznesu). Wersja: 0.2. Status: draft. Data: 2026-12-08.
Id: 001-konto-inwestycyjne. Powiązane: docs/02, docs/03, docs/04, docs/05, docs/06, docs/07 (luki 4, 9).

## Problem
Klient ma dziś dwa rachunki (osobisty i oszczędnościowy) i żaden z nich nie nalicza odsetek. Biznes chce trzeciego rodzaju rachunku – **konta inwestycyjnego** – które nagradza klienta za przeniesienie tam środków. Bez niego produkt nie ma oferty „zarabiającej” i nie da się jej zaprezentować w demo.

## Oczekiwany rezultat
- Klient może otworzyć konto inwestycyjne z poziomu aplikacji (na żądanie).
- Środki na tym koncie są oprocentowane stawką **5% w skali roku**, naliczaną **raz na dobę** i dopisywaną do salda (kapitalizacja dzienna). Dzienna stawka to 5%/365, czyli ok. 0,0137%; efektywnie ok. 5,13% rocznie.
- Klient może wpłacać na konto i wypłacać z niego (przelewy własne w obie strony), bez ograniczeń wypłaty.
- Kryteria sukcesu (propozycja do potwierdzenia): po każdej dobie saldo rośnie zgodnie ze stawką i regułą zaokrąglania; odsetki są widoczne w historii; łączne saldo, historia i asystent uwzględniają nowy rachunek; saldo nigdy nie jest ujemne ani nie przekracza maksymalnego salda.

## Zakres
- W zakresie: nowy rodzaj rachunku „inwestycyjny” (jedno na klienta); otwarcie konta na żądanie; naliczanie odsetek raz na dobę; wpłata i wypłata przez przelew własny; odsetki jako osobny typ wpisu w historii; prezentacja na pulpicie; uwzględnienie w saldzie łącznym i w asystencie; limit maksymalnego salda; oznaczenie stawki jako demonstracyjnej.
- Poza zakresem: przelewy zewnętrzne, podatek od odsetek, produkty inwestycyjne rzeczywiste (fundusze, akcje), blokady/kary za wypłatę, zamykanie konta, wiele kont inwestycyjnych na klienta.

## Dotknięci użytkownicy i systemy
- Rola: klient detaliczny (dziś jedyny użytkownik demo „Anna”).
- Przepływy: pulpit i rachunki (docs/02), przelew własny (docs/03), asystent (docs/04), model danych (docs/06); **nowy przepływ: otwarcie rachunku** (dziś nie istnieje); historia – nowy typ wpisu (dziś tylko przelewy własne, RB-P4).
- Moduły: `lib/bank.js` (rachunki, przelew, widok pulpitu), `lib/chat.js`, `app/api/` (nowy endpoint lub rozszerzenie), `app/bank-ui.js`.
- Nowy proces: cykliczne naliczanie odsetek raz na dobę (dziś system działa wyłącznie na żądanie użytkownika, bez zadań cyklicznych).

## Stan obecny (fakty z dokumentacji i kodu)
- Rachunek nie ma typu ani oprocentowania; ma id, nazwę, 4 ostatnie cyfry, pozycję i saldo w groszach (≥ 0). Dane demo tworzą dokładnie dwa rachunki (`daily`, `savings`) (docs/06, `lib/bank.js`).
- Nie ma funkcji otwierania rachunku; rachunki powstają tylko z danych początkowych (docs/README – poza zakresem).
- Jedyną operacją zmieniającą saldo jest przelew własny w jednej transakcji SQLite; każda zmiana salda ma wpis w `transfers` z kwotą > 0 i różnymi rachunkami (RB-D3). Saldo nie jest wyliczane z historii (docs/06, przypadek 4).
- Historia pokazuje tylko przelewy własne, max 25 pozycji, bez paginacji (RB-P4, docs/02).
- UI zakłada dokładnie 2 rachunki: etykiety „Osobiste/Oszczędnościowe”, pasek podziału wg pierwszego rachunku, domyślny cel przelewu = 2. rachunek (docs/07, luka 9). Asystent filtruje po stałych id `daily`/`savings` (docs/04, przypadek 16).
- UI nie odświeża się automatycznie (docs/02, przypadek 7); przy naliczaniu raz na dobę nie jest to krytyczne.
- Brak zadań w tle, brak migracji schematu (`CREATE TABLE IF NOT EXISTS`) – nowa kolumna (typ/stawka) nie zostanie dodana do istniejących baz (docs/06, przypadek 10).
- Limit kwoty pojedynczego przelewu: 9 999 999,99 zł; brak limitu salda (docs/07, luka 4).
- Rozbieżności docs vs kod: nie wykryto w obszarach dotkniętych zmianą (docs/03 i docs/06 zgodne z `lib/bank.js`).

## Ograniczenia
- Kwoty w groszach jako liczby całkowite (RB-D1, RB-P2); odsetki zaokrąglane do najbliższego grosza (założenie Z3).
- Saldo ≥ 0 i atomowość księgowania (transakcja, ROLLBACK przy błędzie) pozostają bez zmian.
- Autoryzacja obiektowa: klient widzi i otwiera rachunki tylko dla siebie (RB-P1).
- Naliczanie odsetek musi być idempotentne i odporne na restart aplikacji (brak podwójnego ani pominiętego naliczenia za dobę) oraz nie może blokować przelewów (blokada bazy 5 s).
- Standardy repozytorium: logika w `lib/`, obsługa HTTP w `app/api/` przez wspólny wrapper `action()`, testy w `test/` (`node --test`); przed użyciem funkcji Next.js obowiązek lektury `node_modules/next/dist/docs/` (AGENTS.md).
- Zgodność wsteczna: istniejące bazy nie mają migracji – sposób dodania nowych pól jest decyzją techniczną (pytanie otwarte).
- Waluta wyłącznie PLN (RB-P3).

## Założenia i ryzyka
Założenia (propozycje analityka po „odpowiedziach biznesu”; do potwierdzenia przez właściciela produktu):
- Z1: 5% to stawka roczna; dzienna stawka = 5%/365 od salda na koniec poprzedniej doby; kapitalizacja dzienna.
- Z2: Odsetki są finansowane przez bank (demo – bez rachunku źródłowego) i księgowane na tym samym koncie.
- Z3: Zaokrąglanie do najbliższego grosza (połówki w górę).
- Z4: Jedno konto inwestycyjne na klienta; brak minimalnej wpłaty początkowej; otwarcie konta bez dodatkowych danych od klienta.
- Z5: Maksymalne saldo konta inwestycyjnego = 9 999 999,99 zł (spójne z obecnym limitem kwoty przelewu); po jego osiągnięciu naliczanie odsetek zatrzymuje się, a wpłata przekraczająca limit jest odrzucana.
- Z6: Odsetki są widoczne w historii jako osobny typ wpisu raz na dobę (limit 25 pozycji pozostaje, bez zalewania historii).
- Z7: Wypłata bez ograniczeń (bez minimalnego czasu, limitów, kar).
- Z8: Po przerwie w działaniu aplikacji system nalicza zaległe doby (każdą osobno), aby wynik nie zależał od dostępności aplikacji.
- Z9: Asystent podaje saldo konta inwestycyjnego (pytania o „inwestycyjne”); etykiety UI i pasek podziału środków obsługują 3 rachunki.
- Z10: Stawka i zasady oprocentowania są pokazywane klientowi i oznaczone jako demonstracyjne („Tryb demonstracyjny”).

Ryzyka:
- R1 (niskie, było krytyczne): wzrost salda. Przy 5% rocznie przekroczenie zakresu liczb całkowitych (JavaScript ok. 9·10^15 gr) zajęłoby ponad 500 lat dla wpłaty rzędu 100 zł; ryzyko pozostaje tylko dla bardzo dużych wpłat, co pokrywa limit z Z5. Dawny problem wzrostu co minutę został usunięty zmianą stawki i okresu.
- R2: małe salda – przy zaokrąglaniu do najbliższego grosza dzienne odsetki wynoszą 0 gr dla salda poniżej ok. 36,50 zł; klienci z małymi wpłatami nie zobaczą odsetek. Do świadomej akceptacji.
- R3 (obniżone): konto inwestycyjne nie generuje już nieograniczonych kwot, ale nadal tworzy „nowe pieniądze” przenoszone przelewem na pozostałe konta; w demo – bez skutków finansowych.
- R4 (zamknięte): zalew historii wpisami odsetek nie występuje (1 wpis na dobę).
- R5: pierwsza funkcja wymagająca procesu cyklicznego, otwierania rachunku i zmiany schematu bazy – większy zakres techniczny niż sama logika odsetek.
- R6: asystent ze stałymi id i UI zakładające 2 rachunki wymagają zmian, inaczej obraz sald będzie niespójny.
- R7: ryzyko dla demonstracji: stawka może zostać odebrana jako wzorzec produktu realnego; łagodzi je Z10.
- R8: naliczanie zaległych dób (Z8) po długiej przerwie wymaga ochrony przed podwójnym naliczeniem i może wydłużyć jednorazowo operację.

## Pytania otwarte
Zamknięte propozycją (do potwierdzenia przez właściciela produktu; zob. Założenia):
- [x] Maksymalne saldo i zachowanie po jego osiągnięciu – Z5.
- [x] Reguła zaokrąglania odsetek i zachowanie dla małych sald – Z3, R2.
- [x] Widoczność odsetek w historii – Z6.
- [x] Widoczność rosnącego salda bez odświeżania – przy naliczaniu dziennym nie wymagane; do ponownej oceny, gdyby okres się zmienił.
- [x] Zasady otwarcia konta i liczba kont – Z4.
- [x] Ograniczenia wypłaty – Z7.
- [x] Naliczanie po przerwie w działaniu aplikacji – Z8.
- [x] Asystent, etykiety UI i pasek podziału przy 3 rachunkach – Z9.
- [x] Komunikowanie stawki klientowi i oznaczenie demo – Z10.

Nadal otwarte:
- [ ] Jak obsłużyć istniejące bazy bez migracji schematu (nowa baza, ręczna migracja, automatyczne dodanie pól)? (właściciel: zespół techniczny)
- [ ] Czy odsetki stanowią operację księgową wymagającą identyfikatora/audytu (kto i kiedy naliczył)? (właściciel: właściciel produktu / compliance)
- [ ] Potwierdzenie założeń Z1–Z10 przez właściciela produktu (w szczególności Z1 – podstawa naliczania odsetek i Z5 – wartość maksymalnego salda). (właściciel: właściciel produktu)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|--------|------|-------|--------|
| 0.1 | 2026-12-08 | Analityk systemowy | Pierwszy szkic (5% co minutę, składane) |
| 0.2 | 2026-12-08 | Analityk systemowy | Zmiana stawki na 5% rocznie, naliczanie dzienne; uwzględnienie odpowiedzi na pytania otwarte jako założeń Z1–Z10 do potwierdzenia; ponowna ocena ryzyk (R1 obniżone, R4 zamknięte, R2 zmienione); pozostały 3 pytania otwarte |
