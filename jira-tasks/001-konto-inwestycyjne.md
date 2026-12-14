# JIRA Story: Konto inwestycyjne – oprocentowanie 5% rocznie z dziennym naliczaniem odsetek
Wersja: 0.3. Data: 2026-12-14. Id analizy: 001-konto-inwestycyjne.
(Treść przykładowa/treningowa – do ręcznego wklejenia do JIRA.)

## Zmiany względem poprzedniej wersji (0.2 → 0.3)
- Źródła: spec 0.2 → 0.3 (in review), plan 0.2 → 0.3 (in review); intent bez zmian (0.2 draft).
- Pytania otwarte (z audytu bezpieczeństwa): dodano OQ-12 (saldo bazowe doby przy naliczaniu „leniwym”) i OQ-13 (symulacja doby w demo); rozszerzono OQ-3 (minimalny ślad audytowy, uzgadnialność odsetek); dodano pytania zwrotne Z-6, Z-7, Z-8 oraz pytania do architekta A-12 i A-13 (bez odpowiedzi).
- Zależności i ryzyka: E0 obejmuje OQ-12 i OQ-13; uwaga do PR-10 (odczyt jako blokada zapisu); dodano zależności zewnętrzne (symulacja doby, zakres audytu).
- Reguły biznesowe i kryteria akceptacji: bez zmian.
- Status analizy: etap „Spec + Plan (in review)”; architekt odpowiedział na 11 z 13 pytań.

## Zmiany w poprzedniej wersji (0.1 → 0.2)
- Źródła: spec 0.1 → 0.2, plan 0.1 → 0.2; pytania OQ-1, 2, 5, 8 rozstrzygnięte; dodano OQ-10, OQ-11, Z-1…Z-5, założenia A14 i A15, szacunek architekta.

## Pola zgłoszenia
| Pole | Wartość |
|---|---|
| Typ zgłoszenia | Story |
| Projekt | <PROJEKT> |
| Podsumowanie (Summary) | Konto inwestycyjne – odsetki 5% rocznie naliczane dziennie |
| Epik | <EPIK / brak> |
| Priorytet | Do ustalenia |
| Etykiety | analiza-ai-native, konto-inwestycyjne |
| Story points | Do oszacowania przez zespół |

## Opis (User Story)
**Jako** klient detaliczny banku,
**chcę** otworzyć w aplikacji konto inwestycyjne, na którym moje środki są oprocentowane 5% w skali roku z odsetkami naliczanymi raz na dobę,
**aby** zarabiać na środkach przeniesionych z pozostałych rachunków i móc je w każdej chwili wypłacić.

## Kontekst i cel
Klient ma dziś dwa rachunki (osobisty i oszczędnościowy), które nie naliczają odsetek. Biznes chce trzeciego rodzaju rachunku – konta inwestycyjnego – jako oferty „zarabiającej” do prezentacji w demo. Dzienna stawka to 5%/365 (ok. 0,0137%), efektywnie ok. 5,13% rocznie (kapitalizacja dzienna). Stawka jest oznaczona jako demonstracyjna.

## Zakres
- W zakresie: nowy rodzaj rachunku „inwestycyjny” (jedno na klienta); otwarcie konta na żądanie; naliczanie odsetek raz na dobę (także zaległych dób); wpłata i wypłata przelewem własnym; odsetki jako osobny typ wpisu w historii; prezentacja na pulpicie; uwzględnienie w saldzie łącznym i w asystencie; limit maksymalnego salda; oznaczenie „Tryb demonstracyjny”.
- Poza zakresem: przelewy zewnętrzne, podatek od odsetek, produkty inwestycyjne rzeczywiste, blokady/kary za wypłatę, zamykanie konta, wiele kont inwestycyjnych na klienta.

## Reguły biznesowe
- BR-1: stawka 5% rocznie, dzienna = 5%/365 (także w roku przestępnym) – założenie Z1.
- BR-2: odsetki za dobę D = saldo na koniec doby D−1 × stawka dzienna; wpłata w dobie D zarabia od D+1.
- BR-3: zaokrąglanie do najbliższego grosza (połówki w górę); saldo poniżej ok. 36,50 zł = 0 gr odsetek.
- BR-4: doba = dzień kalendarzowy wg czasu Europe/Warsaw.
- BR-5: odsetki za dobę i konto księgowane co najwyżej raz.
- BR-7: saldo konta w przedziale 0 – 9 999 999,99 zł.
- BR-9: naliczenie jest atomowe (saldo i wpis historii razem).
- Szczegóły: spec.md §7.

## Kryteria akceptacji
- AC-1 (FR-1, FR-2, FR-8): Dane: klient bez konta inwestycyjnego, gdy otwiera konto, wtedy ma trzeci rachunek z saldem 0,00 zł; saldo łączne bez zmian.
- AC-2 (FR-3): Dane: klient z kontem inwestycyjnym, gdy próbuje otworzyć kolejne, wtedy odmowa.
- AC-3 (FR-4, BR-1–3): Dane: saldo 10 000,00 zł, gdy mija doba, wtedy odsetki 1,37 zł, saldo 10 001,37 zł.
- AC-4 (BR-3, FR-6): Dane: saldo 100,00 zł, gdy mija doba, wtedy odsetki 0,01 zł i wpis w historii.
- AC-5 (EX-4): Dane: saldo 30,00 zł, gdy mija doba, wtedy 0 gr, brak wpisu.
- AC-6 (BR-2, EX-9): Wpłata w dobie otwarcia nie generuje odsetek za tę dobę; pierwsze odsetki za następną.
- AC-7 (FR-5): Dane: aplikacja niedostępna 3 doby, gdy wznowiona, wtedy naliczone 3 doby osobno, każda raz.
- AC-8 (NFR-1): Ta sama doba przetwarzana dwukrotnie – odsetki zaksięgowane raz.
- AC-9 (FR-12): Wpłata przekraczająca maksymalne saldo jest odrzucona, salda bez zmian.
- AC-10 (FR-12): Saldo = 9 999 999,99 zł – naliczanie nie zwiększa salda.
- AC-11 (FR-7): Wypłata całości na konto osobiste bez kar i ograniczeń.
- AC-12 (FR-11): Asystent podaje saldo konta inwestycyjnego (osobno i w zestawieniu sald).
- AC-13 (FR-10): Przy trzech rachunkach etykiety, pasek podziału i domyślny cel przelewu działają poprawnie.
- AC-14 (FR-6): Historia pokazuje wpis „Odsetki” z kwotą i datą, odróżniony od przelewu.
- AC-15 (FR-9, FR-13): Karta konta pokazuje stawkę 5% rocznie i „Tryb demonstracyjny”.
- Pełna lista: spec.md §11.

## Zależności i ryzyka
- Etapy: E0 (decyzje, w tym OQ-12 i OQ-13) -> E1 (rodzaj rachunku, otwarcie) -> E2 (3 rachunki w UI i przelewie) i E3 (naliczanie) -> E4 (historia) -> E5 (asystent, oznaczenia demo) -> E6 (dokumentacja).
- PR-1 (wysokie): brak migracji schematu bazy – istniejące bazy nie obsłużą nowych pól. Decyzja architekta: nowa, czysta baza (utrata danych demo – do akceptacji, Z-1).
- PR-2 (wysokie): brak zadań cyklicznych. Decyzja architekta: naliczanie „leniwe” przy pierwszym kontakcie klienta po zmianie doby, limit 366 dób na żądanie (do akceptacji, Z-2).
- PR-3 (średnie): podwójne lub pominięte naliczenie. Architekt: unikalność konto + doba wymuszona w bazie.
- PR-5 (średnie): odsetki (1 wpis/dobę) mogą wypychać przelewy z historii (limit 25 pozycji); wpis „Odsetki” bez rachunku źródłowego zmienia RB-D3/RB-P4 (Z-3).
- PR-10 (nowe): przy naliczaniu „leniwym” saldo bez wcześniejszego naliczenia byłoby nieaktualne – proponowane nadrabianie przy każdym odczycie rachunków (Z-5). Uwaga z audytu bezpieczeństwa: odczyt stałby się operacją zapisu (blokada bazy) – do rozważenia naliczanie tylko przy zmianie doby.
- Szacunek architekta (orientacyjnie, wygenerowany): ok. 10,5 osobodnia (E0 0,5; E1 1,5; E2 2; E3 3; E4 1,5; E5 1; E6 1), +20% na regresję.
- PR-4 (wysokie): niespójność UI/asystenta przy 3 rachunkach (stałe id i założenie „2 rachunki”).
- PR-6 (wysokie): małe salda (< ok. 36,50 zł) nie zarabiają – akceptowane.
- Zależności zewnętrzne: właściciel produktu (potwierdzenie założeń, potrzeba symulacji doby w demo – OQ-13), architekt (A-12, A-13), ewentualnie compliance (zakres audytu odsetek – OQ-3, Z-8).

## Pytania otwarte
- [x] OQ-1: obsługa istniejących baz bez migracji schematu – decyzja architekta: nowa, czysta baza dla demo (do akceptacji przez właściciela produktu, A15)
- [x] OQ-2: reprezentacja wpisu odsetek w historii – decyzja architekta: osobny typ wpisu bez rachunku źródłowego, prezentacja „Bank → Konto inwestycyjne” (do akceptacji: OQ-10)
- [ ] OQ-3: czy odsetki wymagają identyfikatora/audytu (właściciel produktu / compliance) – architekt: minimalny ślad (konto, doba, data księgowania) i tak powstanie; audyt bezpieczeństwa proponuje ślad rozszerzony o kwotę i saldo przed/po, uzgadnialność odsetek oraz rejestrowanie zdarzeń bezpieczeństwa
- [ ] OQ-4: potwierdzenie założeń Z1–Z10 i A11–A15 (właściciel produktu) – architekt: brak sprzeciwów technicznych wobec Z1–Z10
- [x] OQ-5: mechanizm naliczania raz na dobę – decyzja architekta: naliczanie „leniwe” przy pierwszym kontakcie klienta po zmianie doby, bez zadania w tle (do akceptacji: OQ-11, A14)
- [ ] OQ-6: zachowanie i komunikat, gdy odsetki przekroczyłyby limit salda (właściciel produktu) – rekomendacja architekta: dopisać do wysokości limitu
- [ ] OQ-7: nadawanie 4 ostatnich cyfr i nazwa nowego rachunku (analityk / właściciel produktu) – propozycja nazwy: „Inwestycyjne”
- [x] OQ-8: ochrona naliczeń przy zmianie czasu/daty systemowej – decyzja architekta: doba = data kalendarzowa Europe/Warsaw; naliczenie za dobę już zaksięgowaną ignorowane
- [ ] OQ-9: czy „ostatnia operacja” w asystencie uwzględnia odsetki (analityk) – architekt: obie opcje równie proste
- [ ] OQ-10 (nowe): akceptacja prezentacji „Bank → Konto inwestycyjne” i zmiany reguł RB-D3/RB-P4 (analityk / właściciel produktu)
- [ ] OQ-11 (nowe): akceptacja naliczania „leniwego” i limitu 366 dób na żądanie (właściciel produktu)
- [ ] OQ-12 (nowe): definicja salda na koniec doby przy naliczaniu „leniwym” – ryzyko naliczenia zaległych dób od salda po wpłacie/wypłacie; czy każda zmiana salda konta inwestycyjnego najpierw nalicza zaległe doby w tej samej operacji (architekt / analityk)
- [ ] OQ-13 (nowe): czy do demo potrzebna jest symulacja doby i jak ją zabezpieczyć, aby nie była furtką do wytwarzania odsetek (właściciel produktu / architekt)
- Pytania zwrotne architekta (plan.md pkt 6): [ ] Z-1 utrata danych demo; [ ] Z-2 naliczanie „leniwe” i limit 366 dób; [ ] Z-3 zmiana reguł historii i limit 25 pozycji; [ ] Z-4 decyzja OQ-6; [ ] Z-5 nadrabianie przy każdym odczycie rachunków; [ ] Z-6 saldo bazowe doby i naliczanie przed każdą zmianą salda; [ ] Z-7 symulacja doby w demo; [ ] Z-8 zakres śladu audytowego odsetek
- Pytania do architekta bez odpowiedzi (plan.md pkt 6): [ ] A-12 saldo bazowe doby przy naliczaniu „leniwym”; [ ] A-13 źródło czasu i symulacja doby

## Definition of Ready
- [ ] Intent zaakceptowany (obecnie: draft 0.2)
- [ ] Spec zaakceptowana (obecnie: in review 0.3)
- [ ] Plan zweryfikowany przez architekta (wykonalność, szacunek) – odpowiedzi A-1…A-11 otrzymane (wygenerowane), czekają na akceptację analityka/właściciela produktu; A-12 i A-13 czekają na odpowiedź architekta
- [ ] Brak otwartych pytań blokujących

## Definition of Done (poziom biznesowy)
- Wszystkie kryteria akceptacji AC-1…AC-15 zaliczone.
- Pytania OQ-1…OQ-9 rozstrzygnięte lub świadomie odroczone przez właściciela produktu.
- Założenia Z1–Z10 i A11–A15 potwierdzone przez właściciela produktu.
- Brak regresji w logowaniu, przelewie i asystencie.
- Dokumentacja docs/02–07 zaktualizowana.
- Specyfikacja i plan mają status `accepted` ustawiony przez właściciela produktu.

## Status analizy (AI-native SDLC – etap Plan)
**Etap ogólny:** Spec + Plan (in review)
**Stan na:** 2026-12-14

| Artefakt | Wersja | Status | Plik |
|---|---|---|---|
| Intent | 0.2 | draft | [intent.md](https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/intent.md) |
| Specyfikacja | 0.3 | in review | [spec.md](https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/spec.md) |
| Plan implementacji | 0.3 | in review | [plan.md](https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/plan.md) |

- Ocena wykonalności przez architekta: odpowiedziano na 11 z 13 pytań (A-1…A-11 z plan.md; odpowiedzi wygenerowane na potrzeby ćwiczenia), bez zastrzeżeń blokujących, z kompromisami do akceptacji; A-12 i A-13 (z audytu bezpieczeństwa) czekają na odpowiedź
- Otwarte pytania: spec – 9 (OQ-3, 4, 6, 7, 9, 10, 11, 12, 13; rozstrzygnięte OQ-1, 2, 5, 8), plan – 8 pytań zwrotnych (Z-1…Z-8) i 2 pytania do architekta (A-12, A-13); intent – 3 (bez zmian); część pytań powtarza się między dokumentami
- Kolejny krok: architekt odpowiada na A-12 i A-13; analityk i właściciel produktu rozstrzygają OQ-3, 4, 6, 7, 9, 10, 11, 12, 13 i Z-1…Z-8 -> decyzje E0 -> zmiana statusów dokumentów na accepted

## Załączniki / linki
- Intent: https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/intent.md
- Specyfikacja: https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/spec.md
- Plan: https://github.com/ROGAL12321/example-bank-repo/blob/main/intent/001-konto-inwestycyjne/plan.md

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|---|---|---|---|
| 0.1 | 2026-12-14 | Analityk systemowy | Pierwsza wersja zgłoszenia na podstawie intent 0.2, spec 0.1, plan 0.1 |
| 0.2 | 2026-12-14 | Analityk systemowy | Synchronizacja z odpowiedziami architekta (wygenerowanymi): pytania otwarte, ryzyka, założenia A14–A15, status analizy; źródła: intent 0.2, spec 0.2, plan 0.2 |
| 0.3 | 2026-12-14 | Analityk systemowy | Synchronizacja z pytaniami z audytu bezpieczeństwa: nowe OQ-12, OQ-13, rozszerzone OQ-3, nowe Z-6…Z-8, A-12, A-13, uzupełnione E0 i zależności; źródła: intent 0.2, spec 0.3, plan 0.3 |
