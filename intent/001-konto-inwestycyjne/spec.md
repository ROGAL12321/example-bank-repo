# Specyfikacja: Konto inwestycyjne z odsetkami naliczanymi dziennie (5% rocznie)
Autor: Analityk systemowy. Wersja: 0.3. Status: in review. Data: 2026-12-14.
Id: 001-konto-inwestycyjne. Intent: intent/001-konto-inwestycyjne/intent.md (wersja 0.2). Plan: plan.md.

## 1. Cel i kontekst
Klient ma dziś dwa rachunki (osobiste, oszczędnościowe), które nie naliczają odsetek. Biznes chce trzeciego rodzaju rachunku – **konta inwestycyjnego** – oprocentowanego 5% w skali roku, z odsetkami naliczanymi raz na dobę i dopisywanymi do salda (kapitalizacja dzienna, efektywnie ok. 5,13% rocznie). Konto ma być prezentowane w demo jako oferta „zarabiająca”.

Kryterium sukcesu: po każdej dobie saldo rośnie zgodnie ze stawką i regułą zaokrąglania; odsetki są widoczne w historii; saldo łączne, pulpit i asystent uwzględniają nowy rachunek; saldo nigdy nie jest ujemne ani nie przekracza maksymalnego salda. (← Intent: Oczekiwany rezultat)

Decyzje analityczne podjęte przy tworzeniu specyfikacji (potwierdzone przez autora):
- „Doba” = dzień kalendarzowy wg czasu Europe/Warsaw (spójnie z datami w historii).
- Wpłata dokonana w trakcie doby zaczyna zarabiać od następnej doby.
- Założenia Z1–Z10 z intentu przyjęte jako baza; pozostają do potwierdzenia przez właściciela produktu.

## 2. Zakres
- W zakresie: nowy rodzaj rachunku „inwestycyjny” (jedno na klienta); otwarcie konta na żądanie; naliczanie odsetek raz na dobę (także zaległych dób); wpłata i wypłata przez przelew własny; odsetki jako osobny typ wpisu w historii; prezentacja na pulpicie; uwzględnienie w saldzie łącznym i w asystencie; limit maksymalnego salda; oznaczenie stawki jako demonstracyjnej.
- Poza zakresem: przelewy zewnętrzne, podatek od odsetek, produkty inwestycyjne rzeczywiste, blokady/kary za wypłatę, zamykanie konta, wiele kont inwestycyjnych na klienta.

## 3. Aktorzy i uprawnienia
| Aktor | Rola w zmianie | Uprawnienia / ograniczenia |
|---|---|---|
| Klient detaliczny (demo: „Anna”) | Otwiera konto, wpłaca, wypłaca, przegląda saldo i odsetki | Widzi i otwiera rachunki wyłącznie dla siebie (RB-P1); jedno konto inwestycyjne |
| System (proces naliczania) | Nalicza i księguje dzienne odsetki | Działa bez udziału klienta; nie może blokować przelewów ani naliczyć dwa razy za tę samą dobę |
| Asystent | Podaje saldo konta inwestycyjnego | Tylko odczyt (RB-C2) |
| Właściciel produktu | Potwierdza założenia i stawkę | Zatwierdza dokumenty |

## 4. Stan obecny (fakty)
- Rachunek nie ma rodzaju ani oprocentowania; ma nazwę, 4 ostatnie cyfry, pozycję i saldo w groszach (≥ 0). Dane demo tworzą dokładnie dwa rachunki. (docs/06, `lib/bank.js`)
- Nie ma funkcji otwierania rachunku; rachunki powstają tylko z danych początkowych. (docs/README, `lib/bank.js`)
- Jedyna operacja zmieniająca saldo to przelew własny, wykonywany atomowo; każda zmiana salda ma wpis przelewu z kwotą > 0 i dwoma różnymi rachunkami (RB-05, RB-D3). Saldo nie jest wyliczane z historii. (docs/03, docs/06)
- Historia zawiera wyłącznie przelewy własne, maks. 25 pozycji, bez paginacji (RB-P4, docs/02). Kwoty w historii są dodatnie, kierunek wynika ze strzałki „źródło → cel”.
- UI zakłada 2 rachunki: stałe etykiety „Osobiste/Oszczędnościowe”, pasek podziału wg pierwszego rachunku, domyślny cel przelewu = 2. rachunek. (docs/02 przyp. 5, docs/07 luka 9)
- Asystent rozpoznaje rachunki po stałych identyfikatorach „osobisty/oszczędnościowy”; nowy rachunek nie byłby filtrowany. (docs/04 przyp. 16, `lib/chat.js`)
- System działa wyłącznie na żądanie użytkownika – brak zadań cyklicznych. Brak migracji schematu bazy (docs/06 przyp. 10).
- Limit kwoty pojedynczego przelewu: 9 999 999,99 zł; brak limitu salda (docs/07 luka 4).
- Rozbieżności docs vs kod w obszarach dotkniętych zmianą: nie wykryto (docs/03 i docs/06 zgodne z `lib/bank.js`; docs/04 zgodne z `lib/chat.js`).

## 5. Opis docelowego zachowania

### 5.1 Przepływ główny
1. Klient na pulpicie widzi akcję „Otwórz konto inwestycyjne” (jeśli jeszcze go nie ma) wraz z informacją o stawce 5% rocznie i oznaczeniem „Tryb demonstracyjny”.
2. Klient potwierdza otwarcie. System tworzy rachunek inwestycyjny z saldem 0,00 zł, jako trzeci rachunek klienta.
3. Klient wpłaca środki przelewem własnym (z konta osobistego lub oszczędnościowego) – istniejący przepływ przelewu, rozszerzony o nowy rachunek.
4. Po zakończeniu każdej doby system nalicza odsetki od salda na koniec poprzedniej doby, dopisuje je do salda i zapisuje wpis „Odsetki” w historii.
5. Klient widzi rosnące saldo na pulpicie, w saldzie łącznym i w odpowiedziach asystenta; w historii widzi dzienne wpisy odsetek.
6. Klient może w dowolnym momencie wypłacić środki przelewem własnym na inny rachunek.

### 5.2 Przepływy alternatywne i wyjątki
| Id | Sytuacja | Oczekiwane zachowanie systemu | Komunikat dla użytkownika (opisowo) |
|---|---|---|---|
| EX-1 | Klient ma już konto inwestycyjne i próbuje otworzyć drugie | Odmowa; nie powstaje nowy rachunek | Informacja, że konto inwestycyjne już istnieje |
| EX-2 | Wpłata przekraczałaby maksymalne saldo (Z5) | Przelew odrzucony w całości, salda bez zmian | Informacja o przekroczeniu maksymalnego salda konta inwestycyjnego |
| EX-3 | Wypłata większa niż saldo | Zachowanie jak dziś (RB-04) | „Brak wystarczających środków na rachunku.” |
| EX-4 | Saldo na koniec poprzedniej doby = 0 lub odsetki zaokrąglone do 0 gr (saldo < ok. 36,50 zł) | Odsetki za dobę = 0; brak zmiany salda; (ZAŁOŻENIE) brak wpisu w historii | Brak |
| EX-5 | Saldo osiągnęło maksymalne saldo | Naliczanie odsetek zatrzymane; saldo nie rośnie | Informacja przy koncie, że osiągnięto limit salda (do doprecyzowania, OQ-6) |
| EX-6 | Aplikacja była niedostępna przez kilka dób | Po wznowieniu system nalicza każdą zaległą dobę osobno, w kolejności dat (Z8); brak dubli i pominięć | Odsetki za zaległe doby widoczne w historii |
| EX-7 | Ta sama doba jest przetwarzana ponownie (restart, równoległe uruchomienie) | Odsetki za dobę księgowane maksymalnie raz | Brak |
| EX-8 | Klient wykonuje przelew w trakcie naliczania | Przelew nie jest blokowany ponad dotychczasowy limit oczekiwania (5 s); wynik obu operacji spójny | Zgodnie z istniejącymi komunikatami błędów |
| EX-9 | Konto otwarte w dobie D | Pierwsze odsetki najwcześniej za dobę D+1 (saldo na koniec D) | Brak |

## 6. Wymagania funkcjonalne
| Id | Wymaganie | Priorytet | Źródło w intencie |
|---|---|---|---|
| FR-1 | System udostępnia nowy rodzaj rachunku „inwestycyjny”, odróżnialny od osobistego i oszczędnościowego. | must | Zakres |
| FR-2 | Klient może otworzyć konto inwestycyjne z poziomu aplikacji, na żądanie, bez podawania dodatkowych danych; konto powstaje z saldem 0,00 zł. | must | Oczekiwany rezultat; Z4 |
| FR-3 | Klient może mieć co najwyżej jedno konto inwestycyjne. | must | Zakres; Z4 |
| FR-4 | System nalicza odsetki raz na dobę dla każdego konta inwestycyjnego i dopisuje je do salda (kapitalizacja dzienna). | must | Oczekiwany rezultat; Z1 |
| FR-5 | Naliczanie obejmuje zaległe doby po przerwie w działaniu aplikacji; każda doba liczona osobno i kolejno. | must | Z8 |
| FR-6 | Każde naliczenie odsetek (o wartości > 0) jest widoczne w historii jako osobny typ wpisu „Odsetki”, z kwotą, datą i wskazaniem konta inwestycyjnego. | must | Z6 |
| FR-7 | Wpłata na konto i wypłata z konta odbywają się przelewem własnym między rachunkami klienta, bez dodatkowych ograniczeń wypłaty. | must | Oczekiwany rezultat; Z7 |
| FR-8 | Konto inwestycyjne jest uwzględnione w saldzie łącznym i w podpisie „Środki na N rachunkach”. | must | Zakres |
| FR-9 | Pulpit prezentuje konto inwestycyjne jako kartę rachunku wraz ze stawką roczną i oznaczeniem demonstracyjnym. | must | Z10 |
| FR-10 | Pasek podziału środków, etykiety rachunków i domyślne wartości formularza przelewu poprawnie działają dla trzech rachunków. | must | Z9; R6 |
| FR-11 | Asystent podaje saldo konta inwestycyjnego na pytania o „inwestycyjne” (w tym łącznie z pytaniem o wszystkie salda). | should | Z9 |
| FR-12 | System egzekwuje maksymalne saldo konta inwestycyjnego 9 999 999,99 zł: odrzuca wpłatę przekraczającą limit i zatrzymuje naliczanie po jego osiągnięciu. | must | Z5 |
| FR-13 | Klient widzi informację o stawce i zasadach oprocentowania oznaczoną jako demonstracyjna. | should | Z10 |

## 7. Reguły biznesowe
| Id | Reguła | Wyjątki / uwagi |
|---|---|---|
| BR-1 | Stawka nominalna 5% w skali roku; stawka dzienna = 5% / 365 (ok. 0,0137%), także w roku przestępnym (ZAŁOŻENIE Z1). | Wartość stawki jest parametrem biznesowym – zmiana stawki nie jest w zakresie. |
| BR-2 | Odsetki za dobę D = saldo na koniec doby D−1 × stawka dzienna. Saldo bazowe obejmuje odsetki z poprzednich dób (kapitalizacja dzienna). | Wpłata/wypłata w dobie D nie zmienia odsetek za dobę D (zarabia od D+1). |
| BR-3 | Odsetki zaokrąglane do najbliższego grosza, połówki w górę (Z3). | Dla salda poniżej ok. 36,50 zł odsetki dzienne = 0 gr (R2, akceptowane). |
| BR-4 | „Doba” = dzień kalendarzowy wg czasu Europe/Warsaw. | Zmiana czasu (zimowy/letni): doba nadal = jeden dzień kalendarzowy. |
| BR-5 | Za jedną dobę i jedno konto odsetki mogą zostać zaksięgowane co najwyżej raz. | Dotyczy restartów i równoległych uruchomień. |
| BR-6 | Odsetki są finansowane przez bank (demo – brak rachunku źródłowego) i księgowane na tym samym koncie (Z2). | Skutek: „nowe pieniądze” w systemie (R3) – akceptowane w demo. |
| BR-7 | Saldo konta inwestycyjnego mieści się w przedziale 0 – 9 999 999,99 zł (Z5). | Zasada saldo ≥ 0 pozostaje bez zmian (RB-D2). |
| BR-8 | Kwoty wyłącznie w groszach jako liczby całkowite; waluta PLN (RB-D1, RB-P3). | – |
| BR-9 | Naliczenie odsetek jest operacją atomową: albo saldo i wpis historii zmieniają się razem, albo wcale (jak RB-05 dla przelewu). | – |
| BR-10 | Konto inwestycyjne otwiera i widzi wyłącznie jego właściciel (RB-P1). | – |
| BR-11 | Istniejące reguły przelewu własnego (RB-01…RB-09) obowiązują bez zmian także dla konta inwestycyjnego, z dodatkowym limitem salda (BR-7). | – |

## 8. Dane (poziom biznesowy)
| Pojęcie | Znaczenie | Uwagi |
|---|---|---|
| Rodzaj rachunku | osobisty / oszczędnościowy / inwestycyjny | Nowy atrybut; dla istniejących rachunków wartość wynika z dotychczasowego przeznaczenia |
| Stawka roczna | 5% (parametr konta lub produktu) | Do rozstrzygnięcia, gdzie jest przechowywana (pytanie do architekta) |
| Saldo | w groszach, 0 – 9 999 999,99 zł | Jak dziś, z dodatkowym górnym limitem dla konta inwestycyjnego |
| Wpis odsetek | data/doba, konto, kwota (gr), typ „Odsetki” | Raz na dobę na konto; kwota > 0 |
| Doba ostatniego naliczenia | informacja, za którą dobę naliczono odsetki | Podstawa do idempotencji i naliczania zaległości |
| Numer rachunku (4 ostatnie cyfry) | Prezentowane na karcie | Sposób nadawania dla nowego rachunku – OQ-7 |

Dane osobowe: bez zmian (e-mail, imię). Nie zbieramy nowych danych od klienta.

## 9. Integracje i wpływ na istniejące funkcje
| Obszar | Wpływ |
|---|---|
| Pulpit i rachunki (docs/02) | Trzecia karta rachunku, nowa akcja otwarcia, łączne saldo, pasek podziału, etykiety, podpis „Środki na N rachunkach” |
| Przelew własny (docs/03) | Wpłata/wypłata z/na konto inwestycyjne; nowy limit salda; domyślny cel przelewu przy 3 rachunkach |
| Historia (docs/02, RB-P4) | Nowy typ wpisu „Odsetki” – zmienia regułę „tylko przelewy własne”; limit 25 pozycji bez zmian |
| Asystent (docs/04) | Rozpoznawanie „inwestycyjne”; pytanie o historię/ostatnią operację może dotyczyć odsetek |
| API i bezpieczeństwo (docs/05) | Nowa operacja otwarcia rachunku; te same kontrole (Origin, sesja, Content-Type) i kody błędów |
| Model danych (docs/06) | Nowe informacje o rachunku i naliczeniach; brak migracji schematu (OQ-1) |
| Proces cykliczny | Nowy typ przetwarzania niezależny od żądań użytkownika (dziś nie istnieje) |
| Dokumentacja i testy | Aktualizacja docs/02–07; nowe testy (naliczanie, idempotencja, zaległości, limit, historia, asystent) |

Kompatybilność wsteczna: dotychczasowi klienci i rachunki działają bez zmian; konto inwestycyjne pojawia się dopiero po otwarciu.

## 10. Wymagania niefunkcjonalne
| Id | Obszar | Wymaganie |
|---|---|---|
| NFR-1 | Poprawność | Naliczenie jest idempotentne i odporne na restart: brak dubli i pominięć za dobę (BR-5). |
| NFR-2 | Spójność | Naliczenie i przelewy nie mogą naruszać salda ≥ 0 ani limitu maksymalnego; operacje atomowe (BR-9). |
| NFR-3 | Dostępność | Naliczanie nie może blokować przelewów powyżej dotychczasowego limitu oczekiwania na blokadę bazy (5 s). |
| NFR-4 | Wydajność | Naliczenie zaległych dób po długiej przerwie nie może uniemożliwić działania aplikacji (R8). |
| NFR-5 | Bezpieczeństwo | Otwarcie rachunku podlega tym samym kontrolom co istniejące operacje (sesja, Origin, autoryzacja obiektowa). |
| NFR-6 | Audyt | Każde naliczenie jest identyfikowalne (które konto, za którą dobę, kiedy zaksięgowane) – zakres do potwierdzenia (OQ-3). |
| NFR-7 | Zgodność z demo | Stawka i zasady prezentowane jako demonstracyjne (Z10). |
| NFR-8 | Standardy | Zgodność ze standardami repozytorium (AGENTS.md: logika w `lib/`, HTTP w `app/api/`, testy w `test/`). |

## 11. Kryteria akceptacji
| Id | Scenariusz (Dane/Gdy/Wtedy) | Powiązane wymagania |
|---|---|---|
| AC-1 | Dane: klient bez konta inwestycyjnego. Gdy otwiera konto. Wtedy ma trzeci rachunek o saldzie 0,00 zł; saldo łączne bez zmian. | FR-1, FR-2, FR-8 |
| AC-2 | Dane: klient z kontem inwestycyjnym. Gdy próbuje otworzyć kolejne. Wtedy odmowa, liczba rachunków bez zmian. | FR-3, EX-1 |
| AC-3 | Dane: saldo 10 000,00 zł na koniec doby D−1. Gdy mija doba D. Wtedy odsetki = 1,37 zł (10 000 × 5%/365 = 1,3699 → 1,37), saldo 10 001,37 zł. | FR-4, BR-1–BR-3 |
| AC-4 | Dane: saldo 100,00 zł. Gdy mija doba. Wtedy odsetki 0,01 zł (0,0137 → 0,01) i wpis w historii. | BR-3, FR-6 |
| AC-5 | Dane: saldo 30,00 zł (poniżej ok. 36,50 zł). Gdy mija doba. Wtedy odsetki 0 gr, saldo bez zmian, brak wpisu. | EX-4, BR-3 |
| AC-6 | Dane: konto z saldem 0 otwarte dziś. Gdy klient wpłaca 1 000,00 zł dziś. Wtedy za dziś odsetek brak; pierwsze odsetki za następną dobę. | BR-2, EX-9 |
| AC-7 | Dane: aplikacja niedostępna 3 doby. Gdy zostaje uruchomiona. Wtedy naliczone są 3 doby osobno (z kapitalizacją), każda dokładnie raz. | FR-5, BR-5 |
| AC-8 | Dane: ta sama doba przetwarzana dwukrotnie (restart). Wtedy odsetki zaksięgowane raz. | NFR-1, EX-7 |
| AC-9 | Dane: saldo 9 999 000,00 zł. Gdy klient wpłaca 1 000,00 zł. Wtedy wpłata odrzucona, salda bez zmian. | FR-12, EX-2 |
| AC-10 | Dane: saldo = 9 999 999,99 zł. Gdy mija doba. Wtedy saldo bez zmian. | FR-12, EX-5 |
| AC-11 | Dane: saldo 1 000,00 zł. Gdy klient wypłaca całość na konto osobiste. Wtedy saldo 0,00 zł, bez kar i ograniczeń. | FR-7 |
| AC-12 | Dane: klient ma konto inwestycyjne. Gdy pyta asystenta „saldo inwestycyjne” i „jakie mam saldo”. Wtedy odpowiedź zawiera saldo konta inwestycyjnego (osobno / razem z pozostałymi). | FR-11 |
| AC-13 | Dane: trzy rachunki. Gdy klient otwiera pulpit i okno przelewu. Wtedy etykiety, pasek podziału i domyślny cel przelewu są poprawne i nie powodują błędu. | FR-10 |
| AC-14 | Dane: naliczone odsetki. Gdy klient otwiera historię. Wtedy widzi wpis „Odsetki” z kwotą i datą, odróżniony od przelewu. | FR-6 |
| AC-15 | Dane: klient widzi kartę konta. Wtedy widoczna jest stawka 5% rocznie i oznaczenie „Tryb demonstracyjny”. | FR-9, FR-13 |

## 12. Założenia
- ZAŁOŻENIE Z1: 5% to stawka roczna; stawka dzienna = 5%/365 (także w roku przestępnym); odsetki od salda na koniec poprzedniej doby; kapitalizacja dzienna.
- ZAŁOŻENIE Z2: Odsetki finansuje bank (demo), księgowane na tym samym koncie.
- ZAŁOŻENIE Z3: Zaokrąglanie do najbliższego grosza (połówki w górę).
- ZAŁOŻENIE Z4: Jedno konto na klienta; brak minimalnej wpłaty; otwarcie bez dodatkowych danych.
- ZAŁOŻENIE Z5: Maksymalne saldo 9 999 999,99 zł; po osiągnięciu naliczanie zatrzymane, wpłata przekraczająca limit odrzucona.
- ZAŁOŻENIE Z6: Odsetki widoczne w historii jako osobny typ wpisu, raz na dobę.
- ZAŁOŻENIE Z7: Wypłata bez ograniczeń.
- ZAŁOŻENIE Z8: Po przerwie naliczane są zaległe doby, każda osobno.
- ZAŁOŻENIE Z9: Asystent, etykiety UI i pasek podziału obsługują 3 rachunki.
- ZAŁOŻENIE Z10: Stawka pokazywana klientowi i oznaczona jako demonstracyjna.
- ZAŁOŻENIE A11 (decyzja autora): doba = dzień kalendarzowy Europe/Warsaw; wpłata w dobie D zarabia od D+1.
- ZAŁOŻENIE A12: Brak wpisu w historii dla odsetek równych 0 gr.
- ZAŁOŻENIE A13: Konto inwestycyjne jest tworzone tylko na żądanie klienta; dane demo nie tworzą go z góry.
- ZAŁOŻENIE A14 (z odpowiedzi architekta, do potwierdzenia): odsetki naliczane są „leniwie” – przy pierwszym kontakcie klienta z aplikacją po zmianie doby (logowanie, pulpit, przelew), nie w tle. Odsetki są więc wiarygodne w chwili, gdy klient je widzi, ale nie powstają, gdy nikt nie korzysta z aplikacji (skutek dla EX-6).
- ZAŁOŻENIE A15 (z odpowiedzi architekta, do potwierdzenia): dla demo dopuszczalne jest uruchomienie na nowej (czystej) bazie; dane demo są odtwarzalne.

## 13. Pytania otwarte
Odpowiedzi architekta (wersja 0.2) zostały wygenerowane na potrzeby ćwiczenia AI-native SDLC; szczegóły w plan.md, pkt 6.

- [x] OQ-1: Istniejące bazy bez migracji schematu. **Odpowiedź architekta:** dla demo wystarczy uruchomienie na nowej bazie (dane demo odtwarzalne); automatyczna migracja poza zakresem. Rodzaj rachunku dla dwóch dotychczasowych kont wynika z ich przeznaczenia. → założenie A15; **do potwierdzenia przez właściciela produktu** (utrata dotychczasowych danych demo).
- [x] OQ-2: Wpis odsetek w historii. **Odpowiedź architekta:** osobny typ wpisu „Odsetki” bez rachunku źródłowego (tylko konto docelowe); reguła „dwa różne rachunki” dotyczy wyłącznie przelewów. Klientowi pokazywany jako „Bank → Konto inwestycyjne”. Skutek: zmiana RB-D3/RB-P4 w dokumentacji. **Pozostaje:** akceptacja analityka (OQ-10).
- [ ] OQ-3: Czy odsetki wymagają identyfikatora/audytu (kto i kiedy naliczył)? **Uwaga architekta:** minimalny ślad (konto, doba, data księgowania) będzie i tak zapisany dla idempotencji; rozszerzony audyt wymaga decyzji. **Uwaga z audytu bezpieczeństwa (SEC-4):** proponowany minimalny ślad to konto, doba, kwota, czas księgowania oraz saldo przed i po naliczeniu, a odsetki powinny być uzgadnialne (np. osobna pozycja „rachunek banku” jako źródło). Czy to wystarcza jako audyt i czy rejestrować też zdarzenia bezpieczeństwa (otwarcie konta, błędy naliczania)? (właściciel: właściciel produktu / compliance)
- [ ] OQ-4: Potwierdzenie Z1–Z10 oraz A11–A15, w szczególności stawki dziennej 5%/365 (też w roku przestępnym) i wartości maksymalnego salda. **Uwaga architekta:** brak sprzeciwów technicznych wobec Z1–Z10. (właściciel: właściciel produktu)
- [x] OQ-5: Mechanizm naliczania raz na dobę. **Odpowiedź architekta:** brak harmonogramu w tle; naliczanie „leniwe” przy pierwszym kontakcie klienta po zmianie doby, z nadrobieniem wszystkich zaległych dób. Gdy nikt nie korzysta z aplikacji, odsetki nie powstają, ale są nadrobione przy kolejnym użyciu. → założenie A14; **do potwierdzenia** (OQ-11).
- [ ] OQ-6: Co przy odsetkach, które zwiększyłyby saldo ponad limit: pominąć całość, czy dopisać do limitu? Jaki komunikat po osiągnięciu limitu? **Rekomendacja architekta:** dopisać do wysokości limitu (prostsze i bardziej przewidywalne), komunikat informacyjny przy karcie konta. (właściciel: właściciel produktu)
- [ ] OQ-7: Jak nadawane są 4 ostatnie cyfry dla nowego rachunku i jaka jest jego nazwa wyświetlana? **Uwaga architekta:** technicznie dowolny sposób; potrzebna decyzja biznesowa (proponowana nazwa „Inwestycyjne”). (właściciel: analityk / właściciel produktu)
- [x] OQ-8: Strefa czasowa/zmiana czasu. **Odpowiedź architekta:** doba liczona jako data kalendarzowa Europe/Warsaw, więc zmiana czasu letni/zimowy nie wpływa na naliczenia; ochrona przed cofnięciem daty systemowej – naliczenie za dobę już zaksięgowaną jest ignorowane (BR-5).
- [ ] OQ-9: Czy pytania asystenta o „ostatnią operację” mają uwzględniać odsetki? **Uwaga architekta:** techniczne obie opcje równie proste; wpis „Odsetki” może być domyślnie pomijany jako operacja klienta. (właściciel: analityk)
- [ ] OQ-10 (nowe): Akceptacja prezentacji wpisu odsetek jako „Bank → Konto inwestycyjne” oraz zmiany reguł RB-D3 i RB-P4 (wpis bez rachunku źródłowego). (właściciel: analityk / właściciel produktu)
- [ ] OQ-11 (nowe): Akceptacja naliczania „leniwego” (A14) – odsetki nie powstają w tle, a klient widzi je dopiero po wejściu do aplikacji. Czy akceptowalny jest limit jednorazowego nadrabiania (propozycja architekta: 366 dób na jedno żądanie, reszta przy kolejnych)? (właściciel: właściciel produktu)
- [ ] OQ-12 (nowe, z audytu bezpieczeństwa SEC-1): Jak definiujemy „saldo na koniec doby D−1” przy naliczaniu „leniwym” (A14)? Ryzyko: klient po długiej przerwie wpłaca dużą kwotę, a zaległe doby zostają naliczone od salda już po wpłacie (odsetki za okres, w którym środków nie było); przy wypłacie odwrotnie. Do rozstrzygnięcia: czy każda zmiana salda konta inwestycyjnego (przelew, otwarcie) musi najpierw naliczyć zaległe doby w tej samej operacji oraz czy system zapamiętuje saldo końcowe doby. Dotyczy BR-2, EX-6, FR-5; po decyzji potrzebny nowy AC („długa przerwa, potem wpłata/wypłata”). (właściciel: architekt / analityk)
- [ ] OQ-13 (nowe, z audytu bezpieczeństwa SEC-3): Czy do prezentacji demo potrzebna jest możliwość „przewinięcia doby” (symulacji czasu)? Jeśli tak: jak ją zabezpieczyć, aby nie była furtką do wytwarzania odsetek (czas nigdy z żądania klienta; symulacja tylko w testach lub za wyłączoną domyślnie flagą środowiskową; zakaz naliczania za dobę z przyszłości). (właściciel: właściciel produktu / architekt)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|---|---|---|---|
| 0.1 | 2026-12-08 | Analityk systemowy | Pierwszy szkic specyfikacji na podstawie intent.md 0.2 |
| 0.2 | 2026-12-14 | Analityk systemowy | Uwzględnienie (wygenerowanych) odpowiedzi architekta z ticketu JIRA: rozstrzygnięto OQ-1, 2, 5, 8; uwagi do OQ-3, 4, 6, 7, 9; nowe OQ-10, OQ-11; nowe założenia A14, A15; status in review |
| 0.3 | 2026-12-14 | Analityk systemowy | Pytania z audytu bezpieczeństwa: nowe OQ-12 (saldo bazowe doby przy naliczaniu leniwym) i OQ-13 (symulacja doby w demo); rozszerzone OQ-3 (minimalny ślad audytowy, uzgadnialność odsetek). Pytania pozostają otwarte, bez zmian wymagań i AC |
