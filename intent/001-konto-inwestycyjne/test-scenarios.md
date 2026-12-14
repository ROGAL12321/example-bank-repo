# Scenariusze testowe: Konto inwestycyjne z odsetkami naliczanymi dziennie (5% rocznie)
Autor: Analityk systemowy. Wersja: 0.1. Status: draft. Data: 2026-12-14.
Id: 001-konto-inwestycyjne. Oparto na: intent (wersja 0.2), spec (wersja 0.3), plan (wersja 0.3), ticket jira-tasks/001-konto-inwestycyjne.md (wersja 0.3).

## 1. Cel i zakres testów
- Cel: zweryfikować, że planowana zmiana spełnia AC-1…AC-15, reguły BR-1…BR-11, wyjątki EX-1…EX-9 i wymagania NFR-1…NFR-8 oraz że nie powoduje regresji w istniejących funkcjach (logowanie, pulpit, przelew własny, historia, asystent).
- W zakresie: otwarcie konta inwestycyjnego, naliczanie odsetek (kwoty, zaokrąglanie, kapitalizacja, zaległe doby, idempotencja, limit salda), wpłata/wypłata przelewem własnym, historia („Odsetki”), pulpit przy 3 rachunkach, asystent, oznaczenia „Tryb demonstracyjny”, uprawnienia i spójność danych.
- Poza zakresem: przelewy zewnętrzne, podatek od odsetek, zamykanie konta, wiele kont inwestycyjnych, produkty rzeczywiste.
- Ograniczenia: zmiana jest niezaimplementowana – scenariusze opisują zachowanie docelowe wg spec 0.3. W repozytorium nie ma `security-audit.md`; wymagania bezpieczeństwa wzięto z BR/NFR oraz pytań OQ-3, OQ-12, OQ-13 (odwołania do SEC-1…SEC-4 pochodzą ze spec/plan, nie z raportu). Scenariusze oznaczone **[WARUNKOWY]** zależą od nierozstrzygniętych pytań i mogą się zmienić po decyzjach E0.

## 2. Streszczenie
- Liczba scenariuszy: 68. Wg typu: pozytywne 16, negatywne 6, brzegowe 25, regresja 8, bezpieczeństwo 9, niefunkcjonalne 3, integracyjne 1. Wg priorytetu: P1 – 36, P2 – 21, P3 – 10, P4 – 1.
- Pokrycie: wszystkie AC-1…AC-15, EX-1…EX-9, FR-1…FR-13, NFR-1…NFR-8 i BR-1…BR-11 poza BR-6 mają co najmniej jeden scenariusz (zob. §7).
- Najważniejsze ryzyka regresji: (1) historia – zapytanie `dashboard()` łączy przelewy z rachunkiem źródłowym i docelowym, więc wpis „Odsetki” bez źródła zniknie z listy lub zepsuje wynik; (2) UI zakłada 2 rachunki (`accounts[1]` jako cel przelewu, pasek podziału wg `accounts[0]`, stałe etykiety); (3) asystent filtruje po stałych `daily`/`savings`, a reguła „ostatn|histori|operacj” ma pierwszeństwo i czyta `transfers[0]`.
- Rekomendacja: zestaw nie może być zamknięty do czasu decyzji OQ-6, OQ-12, OQ-13 oraz doprecyzowania komunikatów i dat wpisów (OQ-14…OQ-17 w §10).

## 3. Mapa wpływów

### 3.1 Wpływ innych modułów na zmianę
| Moduł / część aplikacji | Zależność (co zmiana od niego bierze) | Ryzyko dla zmiany | Źródło | Scenariusze |
|---|---|---|---|---|
| Przelew własny `transfer()` | Wpłata i wypłata to istniejący przelew: walidacje RB-01…RB-09, idempotencja `requestId`, `BEGIN IMMEDIATE`, timeout 5 s | Limit salda 9 999 999,99 zł nie istnieje w kodzie; trzeba go dodać bez zmiany kolejności kontroli (duplikat → rachunki → saldo) | docs/03; `lib/bank.js` l.133–175 | TC-027, TC-028, TC-033, TC-036, TC-037, TC-038 |
| Model danych / schemat | `CREATE TABLE IF NOT EXISTS`, brak migracji; `accounts` bez rodzaju i stawki; `transfers` ma CHECK `source<>destination` i `amount>0` | Nowe pola nie pojawią się w starej bazie (OQ-1/A15); wpis „Odsetki” wymaga nowego typu/tabeli | docs/06 przyp. 10; `lib/bank.js` l.47–70 | TC-005, TC-041, TC-042 |
| Dane początkowe (demo) | Użytkownik „Anna”, 2 rachunki, 3 przelewy tworzone tylko gdy brak `user-demo` | Konto inwestycyjne nie może powstać z danych demo (A13); utrata danych przy nowej bazie (A15) | `lib/bank.js` l.72–92; spec A13, A15 | TC-001, TC-005, TC-006 |
| Sesja i uwierzytelnianie | Otwarcie konta wymaga ważnej sesji, Origin, Content-Type | Nowy endpoint musi przejść te same kontrole w tej samej kolejności | docs/05 „Kolejność kontroli”; A-9 | TC-007, TC-008 |
| Zegar systemowy | Naliczanie zależy od daty (Europe/Warsaw); kod używa `Date.now()`/`new Date()` bez wstrzykiwania | Testy doby wymagają zegara podmienialnego (A-6); błędna data systemowa → odsetki za dobę z przyszłości | `lib/bank.js` l.100–101, 171; plan A-6, A-13 | TC-009…TC-022, TC-062 |
| Formatowanie kwot i dat (`lib/presentation.js`) | `money()` i `formatDate()` (pl-PL, Europe/Warsaw) | Data wpisu wokół północy; format dużych kwot | `lib/presentation.js` | TC-046, TC-053 |
| Zmiana czasu zimowy/letni | Doba = dzień kalendarzowy Europe/Warsaw (BR-4) | Doba 23 h lub 25 h nie może dać dubla ani pominięcia | spec BR-4, OQ-8 | TC-016, TC-017 |
| Współbieżność SQLite (WAL, timeout 5 s) | Naliczanie i przelew używają tych samych blokad | Przelew w trakcie naliczania nie może dostać błędu 500 ponad dotychczasowy limit | docs/03 „Współbieżność”; NFR-3 | TC-020, TC-029, TC-040, TC-066 |

### 3.2 Wpływ zmiany na inne części aplikacji (regresja)
| Moduł / część aplikacji | Potencjalna zmiana zachowania | Ryzyko | Źródło | Scenariusze |
|---|---|---|---|---|
| Historia (`dashboard()`, RB-P4) | Zapytanie robi `JOIN` do rachunku źródłowego i docelowego oraz `LIMIT 25`; wpis „Odsetki” nie ma źródła – zniknie z listy lub zepsuje wynik; 1 wpis/dobę wypycha przelewy z limitu 25 | Wysokie | `lib/bank.js` l.119–126; docs/02 RB-P4 | TC-042, TC-043, TC-044, TC-045 |
| Pulpit – saldo łączne i podpis | „Środki na N rachunkach” przy N=3; suma obejmuje konto inwestycyjne | Niskie | `app/bank-ui.js` l.93, 124 | TC-001, TC-002 |
| Pulpit – pasek podziału | Używa `accounts[0]` jako „Osobiste”, 2 stałe etykiety; trzeci rachunek nie jest uwzględniony | Wysokie | `app/bank-ui.js` l.94, 127–128 | TC-049, TC-050 |
| Pulpit – karta rachunku | Ikona i klasa wg `index === 0`; brak stawki/oznaczenia demo | Średnie | `app/bank-ui.js` l.66–71 | TC-051, TC-052 |
| Okno przelewu | Domyślny cel = `accounts[1]`; listy rachunków; swap źródło/cel; „Dostępne środki” | Wysokie (dziś błąd przy <2 rachunkach) | `app/bank-ui.js` l.148–199; docs/07 luka 9 | TC-048 |
| Asystent – saldo | Filtr po `id === 'savings'`/`'daily'`; brak obsługi „inwestycyjne”; „rachunk” w pytaniu łapie regułę salda | Wysokie | `lib/chat.js` l.12–18; docs/04 przyp. 16 | TC-056, TC-057, TC-058, TC-060 |
| Asystent – „ostatnia operacja” | Reguła 1 czyta `transfers[0]`; wpis „Odsetki” może wyjść jako „ostatni przelew” z pustym źródłem (OQ-9) | Średnie | `lib/chat.js` l.6–11 | TC-059 |
| Istniejące testy `test/bank.test.js` | `deepEqual` sald `[470500, 1262550]`, `deepEqual(bank.dashboard(user.id), before)` po odrzuconych przelewach, `accounts[0].balance` | Wysokie: odczyt z „leniwym” naliczaniem przestaje być bezskutkowy; zmiana liczby/kolejności rachunków | `test/bank.test.js` l.48, 63, 80 | §8, TC-022, TC-060 |
| Kontrakt API `/api/transfers` | Odpowiedź `{accounts[], transfers[]}` – nowy kształt wpisów historii musi być zgodny wstecz z UI | Średnie | docs/05; `app/bank-ui.js` | TC-033, TC-042 |
| Logowanie i sesja | „Leniwe” naliczanie przy logowaniu/pulpicie wydłuża te operacje i może zajmować blokadę zapisu | Średnie | plan A-2, A-10, Z-5 | TC-022, TC-066 |
| Klient bez konta inwestycyjnego | Zachowanie ma być identyczne jak dziś | Wysokie (regresja) | plan §4 „Regresja” | TC-006, TC-060, §8 |
| Dokumentacja docs/02–07 | RB-D3, RB-P4, luka 9, przyp. 16 przestają obowiązywać | Niskie | plan §3 | TC-068 |

## 4. Dane testowe i środowisko
| Id danych | Opis | Użycie |
|---|---|---|
| D-1 | Nowa baza z danymi demo: Anna, osobiste 4 830,50 zł, oszczędnościowe 12 500,00 zł, brak konta inwestycyjnego | regresja, otwarcie konta |
| D-2 | D-1 + konto inwestycyjne z saldem 0,00 zł otwarte „dziś” | AC-6, EX-9 |
| D-3 | Konto inwestycyjne z saldem: 0; 30,00; 36,49; 36,50; 100,00; 10 000,00 zł (osobno) | AC-3, AC-4, AC-5, granice zaokrąglania |
| D-4 | Konto inwestycyjne z saldem 9 999 000,00; 9 999 999,98; 9 999 999,99 zł | AC-9, AC-10, OQ-6 |
| D-5 | Drugi klient testowy (inny `user_id`) z własnym kontem inwestycyjnym | autoryzacja obiektowa |
| D-6 | Zegar podmienialny (A-6): północ Europe/Warsaw, 29 lutego 2028, zmiana czasu 2027-03-28 i 2027-10-31, data cofnięta, data z przyszłości | testy doby |
| D-7 | Baza plikowa i druga instancja procesu | idempotencja, restart |
| D-8 | Stara baza z poprzedniego schematu (bez nowych pól) | OQ-1/A15 |

Wartości kontrolne (liczone niezależnie, stawka 5%/365, zaokrąglenie połówek w górę): 10 000,00 zł → 1,3699 → **1,37 zł**; 100,00 zł → 0,0137 → **0,01 zł**; 36,49 zł → 0,00499 → **0 gr**; 36,50 zł → 0,005 → **0,01 zł**; 73,00 zł → 0,01 → **0,01 zł**; 109,50 zł → 0,015 → **0,02 zł**; 1 000,00 zł → 0,137 → **0,14 zł**; 9 999 999,00 zł → 1 369,86 zł (ponad limit o 1 369,87 zł → przy dopisaniu do limitu **0,99 zł**).

## 5. Scenariusze testowe

### A. Otwarcie konta

### TC-001: Otwarcie konta inwestycyjnego przez klienta bez takiego konta
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy + UAT / tak
- Powiązania: FR-1, FR-2, FR-8, A13, AC-1, E1
- Warunki wstępne: D-1, klient zalogowany.
- Kroki:
  1. Otwórz pulpit.
  2. Sprawdź akcję „Otwórz konto inwestycyjne” wraz ze stawką 5% rocznie i „Tryb demonstracyjny”.
  3. Potwierdź otwarcie.
- Oczekiwany rezultat: powstaje trzeci rachunek o saldzie 0,00 zł; saldo łączne bez zmiany (17 330,50 zł); podpis „Środki na 3 rachunkach”; akcja otwarcia znika lub jest nieaktywna.
- Uwagi: nazwa i 4 cyfry – OQ-7 (ZAŁOŻENIE: „Inwestycyjne”).

### TC-002: Saldo łączne i podpis po otwarciu konta
- Typ / priorytet / poziom / automatyzacja: pozytywny / P2 / systemowy / tak
- Powiązania: FR-8, AC-1
- Warunki wstępne: D-2.
- Kroki:
  1. Odczytaj saldo łączne i podpis.
  2. Porównaj z sumą trzech kart.
- Oczekiwany rezultat: suma = osobiste + oszczędnościowe + 0,00 zł; podpis „Środki na 3 rachunkach”.

### TC-003: Próba otwarcia drugiego konta inwestycyjnego (UI i API)
- Typ / priorytet / poziom / automatyzacja: negatywny / P1 / API + systemowy / tak
- Powiązania: FR-3, EX-1, AC-2, BR-10
- Warunki wstępne: D-2.
- Kroki:
  1. Wywołaj operację otwarcia ponownie (UI i bezpośrednio przez API).
  2. Sprawdź liczbę rachunków.
- Oczekiwany rezultat: odmowa z informacją, że konto inwestycyjne już istnieje; liczba rachunków = 3; brak nowego rekordu.
- Uwagi: kod HTTP i tekst komunikatu niezdefiniowane (OQ-14); ZAŁOŻENIE: 409.

### TC-004: Równoległe dwukrotne otwarcie konta (wyścig)
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / API / tak
- Powiązania: FR-3, NFR-2
- Warunki wstępne: D-1.
- Kroki:
  1. Wyślij jednocześnie dwa żądania otwarcia konta.
  2. Odczytaj rachunki.
- Oczekiwany rezultat: dokładnie jedno konto inwestycyjne; drugie żądanie odrzucone bez błędu 500.
- Uwagi: czy unikalność (klient + rodzaj) jest wymuszona w bazie – do potwierdzenia (analogicznie do A-3).

### TC-005: Uruchomienie aplikacji na starej bazie bez nowych pól [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: negatywny / P2 / systemowy / do oceny
- Powiązania: OQ-1, A15, PR-1
- Warunki wstępne: D-8.
- Kroki:
  1. Uruchom aplikację na starej bazie.
  2. Zaloguj się, otwórz pulpit i spróbuj otworzyć konto.
- Oczekiwany rezultat: zachowanie zgodne z decyzją OQ-1 (udokumentowana instrukcja uruchomienia na nowej bazie albo poprawne działanie); w żadnym razie ciche uszkodzenie danych ani błąd 500 bez opisu.

### TC-006: Dane demo nie tworzą konta inwestycyjnego z góry
- Typ / priorytet / poziom / automatyzacja: pozytywny + regresja / P2 / jednostkowy / tak
- Powiązania: A13, plan §4
- Warunki wstępne: pusta baza, pierwsze uruchomienie.
- Kroki:
  1. Uruchom aplikację.
  2. Odczytaj rachunki klienta demo.
- Oczekiwany rezultat: dokładnie dwa rachunki (osobisty, oszczędnościowy) – zachowanie jak dziś.

### TC-007: Otwarcie konta bez sesji / z wygasłą sesją / z obcego Origin / złym Content-Type
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P1 / API / tak
- Powiązania: NFR-5, BR-10, docs/05
- Warunki wstępne: D-1.
- Kroki:
  1. Wyślij żądanie otwarcia bez ciasteczka.
  2. Z wygasłą sesją.
  3. Z `Sec-Fetch-Site: cross-site`.
  4. Z `Origin` o innym hoście.
  5. Z `Content-Type: text/plain`.
  6. Z ciałem niebędącym obiektem JSON.
- Oczekiwany rezultat: odpowiednio 401, 401, 403, 403, 415, 400 (kolejność kontroli jak w docs/05: pochodzenie → Content-Type → sesja → ciało); brak utworzenia rachunku.
- Uwagi: przy złym Content-Type lub Origin kod wynika z kolejności kontroli – 415/403 przed 401.

### TC-008: Izolacja klientów – otwarcie konta przez A nie dotyczy B
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P1 / API / tak
- Powiązania: BR-10, RB-P1
- Warunki wstępne: D-5.
- Kroki:
  1. Klient A otwiera konto.
  2. Klient B odczytuje pulpit.
  3. Klient B próbuje przelewu na/z konta A (identyfikator konta A).
  4. Klient B dodaje w żądaniu otwarcia pole `userId` klienta A.
- Oczekiwany rezultat: B nie widzi konta A; przelew → 404 „Nie znaleziono wybranych rachunków.”; dodatkowe pole ignorowane, konto powstaje tylko dla zalogowanego.

### TC-009: Otwarcie konta w dobie D – brak odsetek za dobę D
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / systemowy / tak
- Powiązania: EX-9, BR-2, AC-6
- Warunki wstępne: D-6, zegar = D 23:59 Europe/Warsaw.
- Kroki:
  1. Otwórz konto.
  2. Wpłać 1 000,00 zł.
  3. Przesuń zegar na D+1 00:01 i wywołaj naliczanie.
- Oczekiwany rezultat: za dobę D brak odsetek; pierwsze odsetki za D+1 od salda z końca D (1 000,00 zł → 0,14 zł).

### B. Naliczanie odsetek

### TC-010: AC-3 – saldo 10 000,00 zł po jednej dobie
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / jednostkowy / tak
- Powiązania: AC-3, FR-4, BR-1, BR-2, BR-3
- Warunki wstępne: D-3 (10 000,00 zł na koniec D−1), zegar D.
- Kroki:
  1. Wywołaj naliczanie za dobę D.
  2. Odczytaj saldo i historię.
- Oczekiwany rezultat: odsetki 1,37 zł; saldo 10 001,37 zł; wpis „Odsetki” 1,37 zł.

### TC-011: AC-4 – saldo 100,00 zł → 0,01 zł
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / jednostkowy / tak
- Powiązania: AC-4, BR-3, FR-6
- Kroki:
  1. Naliczenie za dobę przy saldzie 100,00 zł.
  2. Odczyt salda i historii.
- Oczekiwany rezultat: odsetki 0,01 zł; saldo 100,01 zł; wpis w historii.

### TC-012: AC-5 – saldo 30,00 zł → 0 gr, brak wpisu
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / jednostkowy / tak
- Powiązania: AC-5, EX-4, BR-3, A12
- Kroki:
  1. Naliczenie przy saldzie 30,00 zł.
  2. Odczyt salda i historii.
- Oczekiwany rezultat: saldo 30,00 zł; brak wpisu w historii; brak błędu.
- Uwagi: czy doba zostaje oznaczona jako „naliczona” mimo 0 gr (wpływ na idempotencję i audyt) – OQ-15.

### TC-013: Granice zaokrąglania 36,49 / 36,50 zł oraz połówki w górę
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / jednostkowy / tak
- Powiązania: BR-3, BR-8, Z3, R2, plan §4
- Dane testowe: salda 36,49; 36,50; 36,51; 73,00; 100,00; 109,50; 1 000,00 zł (wartości wzorcowe w §4).
- Kroki:
  1. Dla każdego salda wykonaj naliczenie za dobę.
  2. Porównaj wynik z tabelą wzorcową.
- Oczekiwany rezultat: 0 gr; 0,01; 0,01; 0,01; 0,01; 0,02; 0,14 zł; wynik nie zależy od błędów zmiennoprzecinkowych (obliczenia na groszach).
- Uwagi: dokładne połówki (np. 109,50 zł) są podatne na błąd arytmetyki zmiennoprzecinkowej – scenariusz ma to wykryć.

### TC-014: Kapitalizacja dzienna przez 3 kolejne doby
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / jednostkowy / tak
- Powiązania: BR-2, FR-4, FR-5
- Dane testowe: saldo startowe 10 000,00 zł, zegar D, D+1, D+2.
- Kroki:
  1. Naliczaj kolejno za 3 doby.
  2. Zapisz salda po każdej dobie.
- Oczekiwany rezultat: 10 001,37 → 10 002,74 (1,3700 od 10 001,37) → 10 004,11 (1,3702 od 10 002,74); trzy osobne wpisy w historii.

### TC-015: AC-7 – nadrobienie 3 dób po przerwie w działaniu aplikacji
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy / tak
- Powiązania: AC-7, FR-5, EX-6, Z8, A14
- Warunki wstępne: D-3 (10 000,00 zł), zegar przesunięty o 3 doby bez żadnej aktywności.
- Kroki:
  1. Zaloguj się lub otwórz pulpit po 3 dobach.
  2. Odczytaj saldo i historię.
- Oczekiwany rezultat: naliczone 3 doby osobno, w kolejności dat, z kapitalizacją (jak TC-014); każda doba dokładnie raz.
- Uwagi: data wpisu (doba czy księgowania) – OQ-16.

### TC-016: Zmiana czasu zimowy/letni – brak dubla i pominięcia
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / jednostkowy / tak
- Powiązania: BR-4, OQ-8, plan §4
- Dane testowe: D-6 – 2027-03-28 (doba 23 h) i 2027-10-31 (doba 25 h); saldo 10 000,00 zł.
- Kroki:
  1. Naliczaj doby w okresie obejmującym zmianę czasu (dzień przed, dzień zmiany, dzień po).
  2. Policz wpisy.
- Oczekiwany rezultat: dokładnie jedno naliczenie na dzień kalendarzowy.

### TC-017: Granica północy Europe/Warsaw vs UTC
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / jednostkowy / tak
- Powiązania: BR-4, A11
- Dane testowe: zegar 2027-06-30 22:30 UTC (= 2027-07-01 00:30 w Warszawie) i 2027-01-31 23:30 UTC (= 2027-02-01 00:30 w Warszawie).
- Kroki:
  1. Wykonaj naliczenie.
  2. Sprawdź, za którą dobę zostało zaksięgowane.
- Oczekiwany rezultat: doba wyznaczana wg Europe/Warsaw, nie UTC.

### TC-018: Rok przestępny – stawka dzienna 5%/365
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / jednostkowy / tak
- Powiązania: BR-1, Z1, A-6
- Dane testowe: zegar 2028-02-28 → 2028-03-01, saldo 10 000,00 zł.
- Kroki:
  1. Naliczaj doby 28.02, 29.02, 01.03.
  2. Porównaj kwoty.
- Oczekiwany rezultat: wszystkie doby liczone stawką 5%/365 (nie 5%/366); 29 lutego jest naliczoną dobą.

### TC-019: AC-8 – ta sama doba przetwarzana dwukrotnie
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / jednostkowy + integracyjny / tak
- Powiązania: AC-8, EX-7, BR-5, NFR-1, A-3
- Kroki:
  1. Wykonaj naliczenie za dobę D.
  2. Wywołaj ponownie to samo naliczenie.
  3. Zrestartuj aplikację (baza plikowa D-7) i wywołaj trzeci raz.
- Oczekiwany rezultat: saldo wzrasta tylko raz; w historii jeden wpis za dobę D; brak błędu widocznego dla klienta.

### TC-020: Równoległe naliczanie z dwóch procesów/żądań
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / integracyjny / tak
- Powiązania: BR-5, NFR-1, EX-7, docs/06 przyp. 6
- Warunki wstępne: D-7, dwie instancje na jednym pliku.
- Kroki:
  1. Jednocześnie wyzwól naliczanie za tę samą dobę z dwóch procesów.
  2. Odczytaj saldo i liczbę wpisów.
- Oczekiwany rezultat: jedno naliczenie na dobę i konto; drugi proces kończy się bez błędu 500 i bez duplikatu.

### TC-021: Zegar cofnięty – ochrona przed ponownym naliczeniem
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / jednostkowy / tak
- Powiązania: OQ-8, BR-5, A-13
- Kroki:
  1. Naliczone doby do D+5.
  2. Ustaw zegar na D+2 i wywołaj naliczanie.
  3. Przywróć zegar do D+5.
- Oczekiwany rezultat: naliczenie za dobę już zaksięgowaną jest ignorowane; saldo bez zmian.

### TC-022: Wielokrotne odczyty tego samego dnia nie tworzą wpisów
- Typ / priorytet / poziom / automatyzacja: brzegowy + regresja / P2 / jednostkowy / tak
- Powiązania: BR-5, A14, Z-5, PR-10
- Kroki:
  1. Naliczenie za D.
  2. Odśwież pulpit 10 razy i zaloguj się ponownie 3 razy tego samego dnia.
  3. Dla klienta bez konta inwestycyjnego sprawdź, że odczyt nie zapisuje niczego do bazy.
- Oczekiwany rezultat: saldo i historia niezmienione po pierwszym naliczeniu; dla klienta bez konta inwestycyjnego odczyt nadal jest bez skutków ubocznych (istniejąca asercja `deepEqual(dashboard, before)`).

### TC-023: Saldo bazowe po wpłacie po długiej przerwie [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo + brzegowy / P1 / systemowy / tak
- Powiązania: BR-2, OQ-12, A-12, Z-6
- Warunki wstępne: konto z saldem 1 000,00 zł; przerwa 30 dób bez aktywności.
- Kroki:
  1. Po 30 dobach klient wpłaca 10 000,00 zł.
  2. Odczytaj odsetki zaksięgowane za zaległe 30 dób.
- Oczekiwany rezultat: zaległe doby naliczone od salda sprzed wpłaty (1 000,00 zł z kapitalizacją), nie po wpłacie. Po decyzji OQ-12 potwierdzić lub skorygować.

### TC-024: Saldo bazowe po wypłacie po długiej przerwie [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo + brzegowy / P1 / systemowy / tak
- Powiązania: BR-2, OQ-12, A-12
- Warunki wstępne: konto z saldem 100 000,00 zł; przerwa 30 dób.
- Kroki:
  1. Po 30 dobach klient wypłaca całość.
  2. Odczytaj odsetki za zaległe doby.
- Oczekiwany rezultat: odsetki za okres, gdy środki były na koncie, są naliczone od salda sprzed wypłaty; saldo nie jest ujemne.

### TC-025: Limit nadrabiania 366 dób [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: brzegowy + niefunkcjonalny / P2 / systemowy / tak
- Powiązania: NFR-4, R8, PR-9, OQ-11, A-2
- Warunki wstępne: saldo 10 000,00 zł; przerwa 400 dób.
- Kroki:
  1. Wejdź do aplikacji i zmierz czas odpowiedzi.
  2. Wejdź ponownie.
- Oczekiwany rezultat: pierwsze wejście nalicza maks. 366 dób (jeśli limit zatwierdzony); reszta przy kolejnych; brak błędów i brak przekroczenia limitu blokady 5 s; brak pominięcia i dubla.

### TC-026: Konto z saldem 0 po całkowitej wypłacie
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / jednostkowy / tak
- Powiązania: EX-4, AC-11
- Kroki:
  1. Wypłać całość salda.
  2. Mija doba.
- Oczekiwany rezultat: odsetki 0 gr; brak wpisu; saldo 0,00 zł; brak błędu.

### C. Limit salda

### TC-027: AC-9 – wpłata przekraczająca maksymalne saldo
- Typ / priorytet / poziom / automatyzacja: negatywny / P1 / API + systemowy / tak
- Powiązania: AC-9, EX-2, FR-12, BR-7, BR-11
- Dane testowe: D-4 (saldo 9 999 000,00 zł); źródło z saldem min. 1 000,00 zł.
- Kroki:
  1. Wpłać 1 000,00 zł.
  2. Odczytaj salda i historię.
- Oczekiwany rezultat: przelew odrzucony w całości; salda i historia bez zmian; komunikat o przekroczeniu maksymalnego salda konta inwestycyjnego.
- Uwagi: kod i treść komunikatu – OQ-14 (ZAŁOŻENIE: 409).

### TC-028: Wpłata do dokładnie limitu i o 1 grosz powyżej
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / API / tak
- Powiązania: FR-12, BR-7
- Dane testowe: saldo 9 999 999,98 zł.
- Kroki:
  1. Wpłać 0,01 zł (→ 9 999 999,99 zł).
  2. Wpłać kolejny 0,01 zł.
- Oczekiwany rezultat: pierwsza wpłata przyjęta (saldo = limit); druga odrzucona.

### TC-029: Dwie równoległe wpłaty przekraczające limit
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / API / tak
- Powiązania: FR-12, NFR-2, BR-7
- Dane testowe: saldo 9 999 000,00 zł; dwa równoległe przelewy po 600,00 zł z osobistego i oszczędnościowego, różne `requestId`.
- Kroki:
  1. Wyślij oba żądania równolegle.
  2. Odczytaj saldo.
- Oczekiwany rezultat: przyjęty jeden przelew; drugi odrzucony; saldo ≤ 9 999 999,99 zł.

### TC-030: AC-10 – saldo równe limitowi, mija doba
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / jednostkowy / tak
- Powiązania: AC-10, EX-5, FR-12
- Dane testowe: saldo 9 999 999,99 zł.
- Kroki:
  1. Naliczenie za dobę.
  2. Odczyt salda, historii, karty konta.
- Oczekiwany rezultat: saldo bez zmian; brak wpisu odsetek; przy koncie informacja o osiągnięciu limitu (treść – OQ-6).

### TC-031: Odsetki, które przekroczyłyby limit [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: brzegowy / P1 / jednostkowy / tak
- Powiązania: OQ-6, A-8, PR-7
- Dane testowe: saldo 9 999 999,00 zł.
- Kroki:
  1. Naliczenie za dobę.
- Oczekiwany rezultat: wg rekomendacji architekta saldo = 9 999 999,99 zł, wpis odsetek = 0,99 zł; alternatywa: pominięcie całości (saldo bez zmian). Do dostosowania po decyzji OQ-6.

### TC-032: Limit salda nie blokuje wypłaty
- Typ / priorytet / poziom / automatyzacja: pozytywny / P2 / API / tak
- Powiązania: FR-7, FR-12, Z7
- Dane testowe: saldo = limit.
- Kroki:
  1. Wypłać 100,00 zł na osobiste.
  2. Mija kolejna doba.
- Oczekiwany rezultat: wypłata przyjęta; saldo 9 999 899,99 zł; kolejna doba nalicza odsetki ponownie.

### D. Wpłata, wypłata, przelew

### TC-033: Wpłata z konta osobistego i oszczędnościowego
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy / tak
- Powiązania: FR-7, BR-11, RB-05, E2
- Warunki wstępne: D-2.
- Kroki:
  1. Przelej 500,00 zł z osobistego na inwestycyjne.
  2. Przelej 1 000,00 zł z oszczędnościowego na inwestycyjne.
- Oczekiwany rezultat: inwestycyjne 1 500,00 zł; osobiste 4 330,50 zł; oszczędnościowe 11 500,00 zł; suma bez zmian; dwa wpisy przelewów w historii; odpowiedź API ma kształt zgodny z UI.

### TC-034: AC-11 – wypłata całości na konto osobiste
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy / tak
- Powiązania: AC-11, FR-7, Z7
- Dane testowe: saldo 1 000,00 zł.
- Kroki:
  1. Przelej całość z inwestycyjnego na osobiste.
- Oczekiwany rezultat: saldo 0,00 zł; bez kar i ograniczeń; wpis przelewu w historii.

### TC-035: EX-3 – wypłata o 1 gr większa niż saldo
- Typ / priorytet / poziom / automatyzacja: negatywny / P1 / API / tak
- Powiązania: EX-3, RB-04
- Dane testowe: saldo 1 000,00 zł; kwota 1 000,01 zł.
- Kroki:
  1. Wyślij przelew.
  2. Odczytaj salda.
- Oczekiwany rezultat: 409 „Brak wystarczających środków na rachunku.”; salda i historia bez zmian.

### TC-036: Idempotencja przelewu na/z konta inwestycyjnego (RB-07, RB-08)
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / API / tak
- Powiązania: BR-11, RB-07, RB-08
- Kroki:
  1. Wykonaj wpłatę z `requestId` X.
  2. Powtórz identyczne żądanie.
  3. Powtórz z inną kwotą i tym samym `requestId`.
- Oczekiwany rezultat: krok 2 → 200 bez drugiego księgowania; krok 3 → 409 „Identyfikator przelewu został już użyty dla innej operacji.”.

### TC-037: Ponowienie przelewu po osiągnięciu limitu (kolejność kontroli)
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / API / tak
- Powiązania: BR-11, FR-12, docs/03 „Kolejność kontroli”
- Dane testowe: wpłata, która przeszła i dała saldo = limit.
- Kroki:
  1. Ponów to samo żądanie (ten sam `requestId`).
- Oczekiwany rezultat: 200 bez błędu limitu (duplikat sprawdzany przed limitem, jak przed saldem w docs/03); saldo bez zmian.

### TC-038: Pozostałe reguły przelewu dla konta inwestycyjnego
- Typ / priorytet / poziom / automatyzacja: negatywny / P2 / API / tak
- Powiązania: RB-01, RB-03, RB-06, RB-09, BR-11
- Kroki:
  1. Przelew z `sourceId` = `destinationId` (konto inwestycyjne).
  2. Kwoty `0`, `0,001`, `12345678`, `-5`.
  3. Tytuł 101 znaków.
  4. Zły `requestId`.
- Oczekiwany rezultat: odpowiednio 400 „Wybierz dwa różne rachunki.”, błędy kwoty, tytułu i `requestId` – jak dziś; salda bez zmian.

### TC-039: AC-6 – wpłata w dobie D nie wpływa na odsetki za dobę D
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy / tak
- Powiązania: AC-6, BR-2, EX-9
- Warunki wstępne: D-2, zegar D.
- Kroki:
  1. Wpłać 1 000,00 zł w dobie D.
  2. Mija doba D, naliczanie.
- Oczekiwany rezultat: za dobę D odsetki = 0; za D+1 odsetki od salda na koniec D (0,14 zł).

### TC-040: Przelew w trakcie naliczania (EX-8)
- Typ / priorytet / poziom / automatyzacja: brzegowy + niefunkcjonalny / P1 / integracyjny / tak
- Powiązania: EX-8, NFR-2, NFR-3, A-5
- Kroki:
  1. Uruchom naliczanie wielu zaległych dób i jednocześnie wykonaj przelew z/na konto inwestycyjne.
  2. Powtórz 20 razy w różnej kolejności.
- Oczekiwany rezultat: oba działania kończą się sukcesem lub błędem w znanym limicie 5 s (bez nowego typu błędu); saldo ≥ 0 i ≤ limitu; wynik deterministyczny (saldo bazowe z końca poprzedniej doby).

### TC-041: Przerwanie naliczania w środku operacji (BR-9)
- Typ / priorytet / poziom / automatyzacja: negatywny / P1 / jednostkowy / tak
- Powiązania: BR-9, NFR-2, docs/06 przyp. 5
- Kroki:
  1. Wymuś błąd po zmianie salda, a przed zapisem wpisu historii.
  2. Uruchom ponownie i odczytaj stan.
- Oczekiwany rezultat: ROLLBACK – saldo i historia bez zmian; kolejne naliczenie za tę dobę przechodzi poprawnie raz.

### E. Historia

### TC-042: AC-14 – wpis „Odsetki” w historii
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / systemowy / tak
- Powiązania: AC-14, FR-6, OQ-2, A-4, Z6
- Kroki:
  1. Naliczone odsetki.
  2. Otwórz historię.
- Oczekiwany rezultat: wpis „Odsetki” z kwotą dodatnią, datą i wskazaniem konta inwestycyjnego (np. „Bank → Konto inwestycyjne”), odróżniony od przelewu; brak „undefined”/„null”/pustego źródła.

### TC-043: Wpis odsetek nie znika z listy (zapytanie z JOIN-ami)
- Typ / priorytet / poziom / automatyzacja: regresja / P1 / jednostkowy / tak
- Powiązania: RB-P4, `dashboard()`
- Kroki:
  1. Zaksięguj odsetki i wykonaj przelewy.
  2. Wywołaj `dashboard()`.
  3. Porównaj liczbę wpisów z liczbą zaksięgowanych odsetek i przelewów.
- Oczekiwany rezultat: wszystkie odsetki i przelewy widoczne (do limitu 25); żaden wpis nie jest gubiony przez łączenie z rachunkiem źródłowym.

### TC-044: Limit 25 pozycji i wypychanie przelewów przez odsetki [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / systemowy / tak
- Powiązania: RB-P4, PR-5, OQ-10, A-4
- Dane testowe: 3 przelewy demo + 24 doby naliczonych odsetek.
- Kroki:
  1. Otwórz historię.
- Oczekiwany rezultat: widocznych 25 najnowszych wpisów, sortowanie malejąco po czasie; zachowanie wypychania przelewów zgodne z decyzją OQ-10 (filtrowanie lub oddzielne limity).

### TC-045: Sortowanie przelewu i odsetek z tym samym czasem
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / jednostkowy / tak
- Powiązania: docs/02 przyp. 4
- Kroki:
  1. Wykonaj przelew i naliczenie w tej samej sekundzie.
  2. Odczytaj kolejność.
- Oczekiwany rezultat: stabilna, deterministyczna kolejność zgodna z kolejnością zapisu.

### TC-046: Data wpisu „Odsetki” i strefa czasowa
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / jednostkowy + UAT / tak
- Powiązania: FR-6, BR-4, docs/02 przyp. 9
- Kroki:
  1. Naliczenie zaksięgowane o 23:50 czasu warszawskiego i o 00:10 następnego dnia.
  2. Sprawdź datę w historii przy różnych strefach przeglądarki.
- Oczekiwany rezultat: data w czasie warszawskim niezależnie od przeglądarki; spójna z regułą z OQ-16.

### TC-047: Brak wpisów dla zerowych odsetek
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / systemowy / tak
- Powiązania: A12, EX-4
- Kroki:
  1. Konto po otwarciu (D-2) bez wpłat; mija 5 dób.
  2. Otwórz historię.
- Oczekiwany rezultat: brak wpisów odsetek; historia zawiera tylko dotychczasowe przelewy.

### F. Pulpit i UI

### TC-048: AC-13 – trzy rachunki: pulpit i okno przelewu
- Typ / priorytet / poziom / automatyzacja: regresja / P1 / systemowy / tak
- Powiązania: AC-13, FR-10, A-7, docs/07 luka 9
- Warunki wstępne: D-2.
- Kroki:
  1. Otwórz pulpit.
  2. Otwórz „Nowy przelew”.
  3. Sprawdź domyślne źródło i cel, listy rachunków, „Dostępne środki”.
  4. Wybierz jako źródło rachunek równy celowi (swap).
- Oczekiwany rezultat: brak błędu; trzy karty; listy zawierają 3 rachunki; domyślny cel ma sens przy 3 rachunkach (OQ-17); swap zamienia drugi rachunek; „Dostępne środki” = saldo wybranego źródła.

### TC-049: Pasek podziału środków przy 3 rachunkach
- Typ / priorytet / poziom / automatyzacja: regresja / P1 / systemowy / do oceny
- Powiązania: FR-10, AC-13
- Dane testowe: osobiste 4 830,50; oszczędnościowe 12 500,00; inwestycyjne 10 000,00 zł.
- Kroki:
  1. Odczytaj pasek i etykiety.
  2. Wpłać na inwestycyjne i odczytaj ponownie.
- Oczekiwany rezultat: pasek i etykiety obejmują wszystkie trzy rachunki; suma udziałów = 100%; etykiety wynikają z rodzaju rachunku, nie z pozycji.

### TC-050: Pasek podziału – łączne saldo 0 przy 3 rachunkach
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / systemowy / tak
- Powiązania: docs/02 przyp. 1
- Kroki:
  1. Wszystkie rachunki 0,00 zł.
  2. Odczytaj pasek.
- Oczekiwany rezultat: brak dzielenia przez zero; pasek w stanie neutralnym.

### TC-051: AC-15 – stawka i „Tryb demonstracyjny” na karcie
- Typ / priorytet / poziom / automatyzacja: pozytywny / P2 / UAT / tak
- Powiązania: AC-15, FR-9, FR-13, NFR-7, Z10
- Kroki:
  1. Sprawdź kartę konta inwestycyjnego i akcję otwarcia przed założeniem konta.
- Oczekiwany rezultat: widoczna stawka „5% rocznie” i oznaczenie „Tryb demonstracyjny”; informacja o zasadach oprocentowania; karty osobiste/oszczędnościowe bez stawki.

### TC-052: Wygląd karty nie zależy od pozycji
- Typ / priorytet / poziom / automatyzacja: regresja / P3 / UAT / nie
- Powiązania: FR-9, `AccountCard`
- Kroki:
  1. Porównaj wygląd trzech kart.
  2. Zmień kolejność (`position`) w danych testowych.
- Oczekiwany rezultat: ikona i styl wynikają z rodzaju rachunku; karta osobista/oszczędnościowa nie zmienia wyglądu.

### TC-053: Formatowanie salda z odsetkami i dużych kwot
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / UAT / tak
- Powiązania: BR-8, docs/02 przyp. 10
- Dane testowe: 10 001,37; 9 999 999,99; 0,01 zł.
- Kroki:
  1. Wyświetl salda.
- Oczekiwany rezultat: „10 001,37 zł”, „9 999 999,99 zł”, „0,01 zł” (pl-PL, separator tysięcy).

### TC-054: Brak automatycznego odświeżania po zmianie doby
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / UAT / nie
- Powiązania: docs/02 przyp. 7, intent „Stan obecny”
- Kroki:
  1. Otwórz pulpit przed północą i pozostaw otwarty po zmianie doby.
  2. Wykonaj przelew (UI dostaje świeże dane).
  3. Przeładuj stronę.
- Oczekiwany rezultat: bez przeładowania saldo nie rośnie samo (akceptowane); po przelewie/przeładowaniu widoczne są odsetki; brak błędów.

### TC-055: Podwójne kliknięcie „Potwierdź otwarcie” i odświeżenie w trakcie żądania
- Typ / priorytet / poziom / automatyzacja: brzegowy / P2 / UAT / do oceny
- Powiązania: FR-3, docs/01 przyp. 13
- Kroki:
  1. Kliknij dwa razy „Potwierdź otwarcie”.
  2. Odśwież stronę w trakcie żądania.
  3. Użyj przycisku „wstecz”.
- Oczekiwany rezultat: przycisk blokowany na czas żądania; jedno konto; po odświeżeniu stan spójny, akcja otwarcia niedostępna.

### G. Asystent

### TC-056: AC-12 – saldo konta inwestycyjnego i zestawienie sald
- Typ / priorytet / poziom / automatyzacja: pozytywny / P1 / jednostkowy / tak
- Powiązania: AC-12, FR-11, Z9
- Warunki wstępne: konto z saldem 10 001,37 zł.
- Kroki:
  1. Zapytaj „saldo inwestycyjne” i „stan konta inwestycyjnego”.
  2. Zapytaj „Jakie mam saldo?”.
- Oczekiwany rezultat: odpowiedź 1 – tylko konto inwestycyjne; odpowiedź 2 – trzy rachunki, każdy w osobnej linii.

### TC-057: Asystent – filtry istniejących rachunków po dodaniu trzeciego
- Typ / priorytet / poziom / automatyzacja: regresja / P1 / jednostkowy / tak
- Powiązania: docs/04 przyp. 2, 3, 16, FR-11
- Kroki:
  1. „Saldo oszczędnościowe”.
  2. „Stan konta osobistego”.
  3. „Saldo osobiste i oszczędnościowe” (dziś: tylko oszczędnościowe).
- Oczekiwany rezultat: odpowiedzi 1 i 2 – po jednym rachunku jak dziś; 3 – zachowanie bez zmian (tylko oszczędnościowe) lub zgodne z nową decyzją; konto inwestycyjne nie pojawia się w odpowiedziach filtrowanych.

### TC-058: Asystent – pytania mieszane, nierozpoznane słowa, wielkie litery
- Typ / priorytet / poziom / automatyzacja: brzegowy / P3 / jednostkowy / tak
- Powiązania: docs/04 przyp. 7, 8, 9, 18
- Dane testowe: „SALDO INWESTYCYJNE”, „srodki na inwestycyjnym”, „inwestycje”, „ile zarobiłem na inwestycyjnym”, „stan i przelew”.
- Oczekiwany rezultat: pierwsze dwa rozpoznane (słowa „sald/srodk”); „inwestycje” i „ile zarobiłem…” – komunikat domyślny (ZAŁOŻENIE: brak raportu odsetek); pytania mieszane – odpowiedź tylko na pierwszą pasującą regułę.

### TC-059: Asystent – „ostatnia operacja” po naliczeniu odsetek [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: regresja / P2 / jednostkowy / tak
- Powiązania: OQ-9, FR-6, docs/04 reguła 1
- Kroki:
  1. Po naliczeniu odsetek i przelewie zapytaj „Ostatni przelew”, „historia”, „ostatnia operacja”.
- Oczekiwany rezultat: odpowiedź nie zawiera „Z „undefined” na „…”” ani pustego źródła; zgodnie z OQ-9 odsetki są pomijane albo opisane; „Ostatni przelew” dotyczy przelewu.

### TC-060: Asystent i pulpit dla klienta bez konta inwestycyjnego
- Typ / priorytet / poziom / automatyzacja: regresja / P2 / jednostkowy / tak
- Powiązania: docs/04, plan §4
- Warunki wstępne: D-1.
- Kroki:
  1. „Saldo inwestycyjne” przed otwarciem konta.
  2. Pozostałe pytania z docs/04 (saldo, ostatni przelew, jak przelać).
  3. Uruchom istniejące testy z `test/bank.test.js`.
- Oczekiwany rezultat: „Brak pasujących rachunków.” (lub zdefiniowany komunikat) – bez błędu; pozostałe odpowiedzi i testy identyczne jak dziś.

### TC-061: Asystent nie wykonuje otwarcia konta ani przelewu (RB-C2)
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P2 / jednostkowy / tak
- Powiązania: RB-C2, spec §3
- Kroki:
  1. „Otwórz konto inwestycyjne”, „wpłać 1000 na inwestycyjne”.
- Oczekiwany rezultat: tylko instrukcja/komunikat domyślny; liczba rachunków i salda bez zmian.

### H. Bezpieczeństwo, audyt, czas

### TC-062: Odsetki z przyszłości i źródło czasu [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P1 / API / tak
- Powiązania: OQ-13, A-13, Z-7
- Kroki:
  1. Próba przekazania daty/doby w żądaniu (nagłówki, ciało, parametry) do otwarcia, przelewu, czatu i odczytu.
  2. Ustaw błędną datę systemową (przyszłość) i uruchom naliczanie.
  3. Spróbuj wywołać punkty „symulacji doby”, jeśli istnieją.
- Oczekiwany rezultat: czas nigdy nie pochodzi z żądania klienta; symulacja doby niedostępna z poziomu aplikacji i wyłączona domyślnie; naliczenie za dobę z przyszłości odrzucone lub zablokowane.

### TC-063: Ślad audytowy naliczenia [WARUNKOWY]
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P2 / jednostkowy / tak
- Powiązania: NFR-6, OQ-3, Z-8
- Kroki:
  1. Zaksięguj odsetki.
  2. Odczytaj ślad (konto, doba, kwota, czas księgowania, saldo przed/po – jeśli zatwierdzone).
- Oczekiwany rezultat: dla każdego naliczenia identyfikowalne konto, doba i czas księgowania; rozszerzone pola wg decyzji OQ-3; brak danych wrażliwych w śladzie i logach; uzgadnialność: suma odsetek = suma wpisów.

### TC-064: Komunikaty błędów i logi nie ujawniają szczegółów technicznych
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P2 / API / tak
- Powiązania: docs/05, NFR-5
- Kroki:
  1. Wywołaj błędy: limit salda, drugie konto, zablokowana baza (timeout 5 s), błąd naliczania.
  2. Sprawdź odpowiedzi HTTP i logi serwera.
- Oczekiwany rezultat: komunikaty biznesowe po polsku lub „Wystąpił błąd. Spróbuj ponownie.” (500); brak śladów stosu/SQL w odpowiedziach; logi bez haseł i tokenów.

### TC-065: Nietypowe dane i dodatkowe pola w żądaniach
- Typ / priorytet / poziom / automatyzacja: bezpieczeństwo / P3 / API / tak
- Powiązania: docs/05 (parametryzowane SQL), RB-06
- Dane testowe: tytuł `'; DROP TABLE accounts;--`, `<script>alert(1)</script>`, emoji; bardzo długie `sourceId`; dodatkowe pola `rate`, `balance`, `type` w żądaniu otwarcia i przelewu.
- Oczekiwany rezultat: dane zapisane lub odrzucone bez wykonania; tytuł wyświetlany jako tekst; klient nie może ustawić stawki, salda ani rodzaju rachunku.

### I. Niefunkcjonalne i dane

### TC-066: Wydajność pulpitu i logowania z naliczaniem
- Typ / priorytet / poziom / automatyzacja: niefunkcjonalny / P3 / systemowy / do oceny
- Powiązania: NFR-3, NFR-4, Z-5, PR-10
- Kroki:
  1. Zmierz czas odpowiedzi pulpitu/logowania dla 1, 30 i 366 zaległych dób.
  2. Wykonaj 50 równoległych odczytów pulpitu po zmianie doby.
- Oczekiwany rezultat: brak przekroczenia limitu blokady 5 s i błędów 500; naliczenie raz (jak TC-020); odczyty nie blokują przelewów ponad dotychczasowy limit.

### TC-067: Trwałość po restarcie i spójność sald z historią operacji
- Typ / priorytet / poziom / automatyzacja: integracyjny / P2 / jednostkowy / tak
- Powiązania: docs/06 przyp. 2, 4, NFR-1, BR-6
- Kroki:
  1. Wykonaj otwarcie konta, wpłatę, 3 doby odsetek, wypłatę.
  2. Zrestartuj aplikację.
  3. Zsumuj wpisy (wpłaty − wypłaty + odsetki) i porównaj z saldem konta.
  4. Porównaj sumę wszystkich sald klienta przed i po naliczeniach.
- Oczekiwany rezultat: dane trwałe; saldo = suma operacji; po restarcie brak ponownego naliczenia; suma sald klienta rośnie dokładnie o zaksięgowane odsetki (BR-6, „nowe pieniądze” – akceptowane w demo).

### TC-068: Zgodność dokumentacji i testów z wdrożeniem
- Typ / priorytet / poziom / automatyzacja: regresja / P4 / przegląd / nie
- Powiązania: NFR-8, E6, DoD
- Kroki:
  1. Porównaj docs/02–07 z zachowaniem aplikacji (RB-D3, RB-P4, luka 9, przyp. 16, nowy endpoint).
  2. Uruchom `node --test` na istniejących i nowych testach.
- Oczekiwany rezultat: dokumentacja opisuje trzy rachunki, nowy typ wpisu i nowy endpoint; wszystkie testy (istniejące i nowe) przechodzą; zaktualizowane asercje zamiast usuniętych.

## 6. Przypadki brzegowe (podsumowanie)
| Obszar | Przypadek | Scenariusz |
|---|---|---|
| Kwoty | Saldo 0; 30,00; 36,49; 36,50; połówki grosza | TC-012, TC-013, TC-026 |
| Kwoty | Limit 9 999 999,99 zł: równo, +1 gr, odsetki ponad limit | TC-028, TC-030, TC-031 |
| Kwoty | Wypłata o 1 gr ponad saldo | TC-035 |
| Doba i czas | Północ Europe/Warsaw vs UTC | TC-017 |
| Doba i czas | Zmiana czasu zimowy/letni | TC-016 |
| Doba i czas | Rok przestępny | TC-018 |
| Doba i czas | Zegar cofnięty / z przyszłości | TC-021, TC-062 |
| Doba i czas | Otwarcie konta i wpłata w dobie D | TC-009, TC-039 |
| Naliczanie | 3 doby po przerwie, 366+ dób | TC-015, TC-025 |
| Naliczanie | Wpłata/wypłata po długiej przerwie (saldo bazowe) | TC-023, TC-024 |
| Współbieżność | Równoległe otwarcie konta | TC-004 |
| Współbieżność | Równoległe naliczanie, przelew w trakcie naliczania | TC-020, TC-040 |
| Współbieżność | Dwie wpłaty przekraczające limit | TC-029 |
| Atomowość | Przerwanie w trakcie naliczania | TC-041 |
| Idempotencja | Ta sama doba dwa razy / restart; ten sam `requestId` | TC-019, TC-036, TC-037 |
| Historia | Limit 25, JOIN z rachunkiem źródłowym, ten sam czas | TC-043, TC-044, TC-045 |
| UI | Trzy rachunki: pasek, etykiety, domyślny cel, swap | TC-048, TC-049, TC-052 |
| UI | Podwójne kliknięcie, odświeżenie, nieaktualne dane | TC-054, TC-055 |
| Asystent | „inwestycyjne”, pytania mieszane, brak konta | TC-056…TC-061 |
| Sesja/uprawnienia | Brak sesji, Origin, Content-Type, cudzy zasób | TC-007, TC-008 |
| Schemat | Stara baza bez nowych pól | TC-005 |

## 7. Macierz pokrycia
| Wymaganie | Scenariusze | Uwagi |
|---|---|---|
| AC-1 | TC-001, TC-002 | |
| AC-2 | TC-003, TC-004 | |
| AC-3 | TC-010 | |
| AC-4 | TC-011 | |
| AC-5 | TC-012 | |
| AC-6 | TC-009, TC-039 | |
| AC-7 | TC-014, TC-015 | |
| AC-8 | TC-019, TC-020 | |
| AC-9 | TC-027, TC-029 | |
| AC-10 | TC-030 | |
| AC-11 | TC-034 | |
| AC-12 | TC-056, TC-057, TC-060 | |
| AC-13 | TC-048, TC-049 | |
| AC-14 | TC-042, TC-043 | |
| AC-15 | TC-051 | |
| FR-1…FR-3 | TC-001, TC-003, TC-004, TC-006 | |
| FR-4, FR-5 | TC-010, TC-014, TC-015, TC-025 | |
| FR-6 | TC-011, TC-042…TC-047 | |
| FR-7 | TC-033, TC-034, TC-038 | |
| FR-8 | TC-001, TC-002 | |
| FR-9, FR-13 | TC-051, TC-052 | |
| FR-10 | TC-048, TC-049, TC-050 | |
| FR-11 | TC-056…TC-060 | |
| FR-12 | TC-027…TC-032 | |
| BR-1…BR-3 | TC-010, TC-011, TC-013, TC-018 | |
| BR-4 | TC-016, TC-017, TC-046 | |
| BR-5 | TC-019…TC-022 | |
| BR-6 | TC-067 (krok 4) | Pokrycie pośrednie – kontrola sumy sald; brak osobnego scenariusza |
| BR-7 | TC-027…TC-031 | |
| BR-8 | TC-013, TC-053 | |
| BR-9 | TC-041 | |
| BR-10 | TC-003, TC-007, TC-008 | |
| BR-11 | TC-033, TC-036…TC-038 | |
| EX-1…EX-9 | EX-1: TC-003; EX-2: TC-027; EX-3: TC-035; EX-4: TC-012; EX-5: TC-030; EX-6: TC-015, TC-025; EX-7: TC-019, TC-020; EX-8: TC-040; EX-9: TC-009 | |
| NFR-1, NFR-2 | TC-019, TC-020, TC-029, TC-040, TC-041, TC-067 | |
| NFR-3, NFR-4 | TC-025, TC-040, TC-066 | |
| NFR-5 | TC-007, TC-008, TC-064 | |
| NFR-6 | TC-063 | Warunkowy (OQ-3) |
| NFR-7 | TC-051 | |
| NFR-8 | TC-068 | |
Luki: BR-6 ma tylko pokrycie pośrednie (TC-067). Scenariusze bez bezpośredniego wymagania w spec: TC-050 (docs/02), TC-054 (docs/02), TC-065 (docs/05) – dotyczą istniejących zachowań; nie wskazują luki w spec, ale wymagają potwierdzenia, czy mają być w zakresie tej zmiany.

## 8. Regresja – rekomendowany zestaw
| Obszar | Co uruchomić | Dlaczego |
|---|---|---|
| Przelew własny | Pięć istniejących testów w `test/bank.test.js` (przed i po zmianie), TC-036, TC-037, TC-038 | Zmiana dotyka `transfer()` (limit salda) i `dashboard()` |
| Klient bez konta inwestycyjnego | TC-006, TC-022 (krok 3), TC-060 | Plan §4: „klient bez konta widzi zachowanie jak dziś” |
| Historia | TC-043, TC-044, TC-045, TC-047 | Zmiana zapytania i reguły RB-P4 |
| Pulpit/UI | TC-048, TC-049, TC-052, TC-053 | Stałe założenie 2 rachunków |
| Asystent | TC-057, TC-058, TC-059, TC-060 | Stałe id `daily`/`savings`, kolejność reguł |
| Logowanie/sesja | Istniejący test sesji, TC-007, TC-066 | Naliczanie „leniwe” przy logowaniu/pulpicie |
| Odczyt bez skutków ubocznych | Asercja `deepEqual(dashboard, before)` po odrzuconych przelewach: dla klienta bez konta inwestycyjnego bez zmian; wersja dla klienta z kontem – do zaktualizowania po decyzji Z-5 | Odczyt z naliczaniem przestaje być operacją tylko do odczytu |

## 9. Założenia
- ZAŁOŻENIE: scenariusze opisują zachowanie docelowe wg spec 0.3 i plan 0.3; po decyzjach E0 scenariusze oznaczone [WARUNKOWY] wymagają aktualizacji.
- ZAŁOŻENIE: kod błędu dla drugiego konta i przekroczenia limitu salda to 409 (brak definicji w spec).
- ZAŁOŻENIE: do testowania doby dostępny jest zegar podmienialny (plan A-6); bez niego scenariusze TC-009…TC-022 są wykonalne tylko na poziomie jednostkowym.
- ZAŁOŻENIE: wartości kontrolne odsetek liczone są niezależnie od aplikacji (§4) przed wykonaniem testów.
- ZAŁOŻENIE: scenariusze UI (UAT) wykonywane ręcznie; jednostkowe i API – automatycznie w `node --test`.

## 10. Pytania otwarte
- [ ] OQ-14: Jakie kody HTTP i komunikaty dla EX-1 (drugie konto) i EX-2 (przekroczenie limitu salda)? (właściciel: analityk)
- [ ] OQ-15: Czy doba z odsetkami równymi 0 gr jest zapisywana jako „naliczona” (wpływ na idempotencję i ślad audytowy)? (właściciel: architekt / analityk)
- [ ] OQ-16: Jaką datę ma wpis „Odsetki” – dobę, za którą naliczono, czy czas księgowania (istotne przy nadrabianiu zaległych dób)? (właściciel: analityk)
- [ ] OQ-17: Jaki ma być domyślny cel/źródło w oknie przelewu przy 3 rachunkach i jak opisać etykiety/pasek (rodzaj rachunku)? (właściciel: analityk / właściciel produktu)
- [ ] Do rozstrzygnięcia przed finalizacją scenariuszy: OQ-3, OQ-6, OQ-9, OQ-10, OQ-11, OQ-12, OQ-13, Z-5 (czy odczyt wywołuje naliczanie). (właściciel: właściciel produktu / architekt)
- [ ] Czy do testów akceptacyjnych dostępny będzie mechanizm „przewinięcia doby” poza testami automatycznymi (OQ-13)? Bez niego scenariusze doby w UAT nie są wykonalne. (właściciel: właściciel produktu / architekt)
- [ ] Brak `security-audit.md` – zalecane uruchomienie skilla `security-audit` i uzupełnienie scenariuszy o ustalenia SEC-n. (właściciel: analityk)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|---|---|---|---|
| 0.1 | 2026-12-14 | Analityk systemowy | Pierwszy szkic scenariuszy (68 TC) na podstawie intent 0.2, spec 0.3, plan 0.3, ticket 0.3 |
