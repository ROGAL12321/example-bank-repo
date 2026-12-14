# Plan implementacji: Konto inwestycyjne z odsetkami naliczanymi dziennie (5% rocznie)
Autor: Analityk systemowy. Wersja: 0.3. Status: in review. Data: 2026-12-14.
Id: 001-konto-inwestycyjne. Specyfikacja: spec.md (wersja 0.3).

## 1. Podejście (poziom koncepcyjny)
Zmiana dotyka trzech niezależnych obszarów: (a) nowy rodzaj rachunku i jego otwarcie, (b) obsługa trzech rachunków w całej aplikacji (pulpit, przelew, asystent), (c) proces naliczania odsetek – nowy dla systemu, bo dziś nic nie dzieje się bez żądania użytkownika. Proponuję dostarczać w kolejności, która daje wartość i ogranicza ryzyko:
1. Najpierw fundament (rodzaj rachunku, otwarcie, obsługa 3 rachunków), bo bez niego nic nie da się pokazać.
2. Potem sama reguła naliczania, weryfikowalna na danych testowych.
3. Na końcu prezentacja odsetek w historii, asystent i oznaczenia demo.
Etapy 1–2 niosą największe ryzyko techniczne (zmiana struktury danych bez migracji, proces cykliczny) – dlatego pytania do architekta (pkt 6) powinny zostać rozstrzygnięte przed startem.

## 2. Etapy
| Etap | Cel | Zakres (wymagania ze spec) | Zależności | Rezultat weryfikowalny |
|---|---|---|---|---|
| E0 | Rozstrzygnięcie decyzji przed startem | OQ-1, OQ-2, OQ-3, OQ-4, OQ-5, OQ-6, OQ-7, OQ-12, OQ-13 | Właściciel produktu, architekt | Decyzje zapisane w spec.md (wersja 1.0); zatwierdzone założenia Z1–Z10, A11–A13 |
| E1 | Nowy rodzaj rachunku i otwarcie konta | FR-1, FR-2, FR-3, BR-10, NFR-5 | E0 (OQ-1, OQ-7) | AC-1, AC-2: klient otwiera jedno konto, saldo 0,00 zł |
| E2 | Obsługa trzech rachunków w UI i przelewie | FR-7, FR-8, FR-10, FR-12 (wpłata ponad limit), BR-7, BR-11 | E1 | AC-9, AC-11, AC-13: wpłata i wypłata działają, saldo łączne, pasek i etykiety poprawne |
| E3 | Naliczanie odsetek (reguła i księgowanie) | FR-4, FR-5, FR-12 (zatrzymanie naliczania), BR-1…BR-6, BR-9, NFR-1…NFR-4 | E1; E0 (OQ-5, OQ-6, OQ-12, OQ-13) | AC-3…AC-8, AC-10: poprawne kwoty, brak dubli, zaległe doby, zatrzymanie na limicie |
| E4 | Odsetki w historii | FR-6, EX-4, OQ-2 | E3 | AC-14: wpis „Odsetki” widoczny, limit 25 pozycji zachowany |
| E5 | Asystent i oznaczenia demo | FR-9, FR-11, FR-13, NFR-7 | E1, E4 | AC-12, AC-15: asystent podaje saldo, widoczna stawka i „Tryb demonstracyjny” |
| E6 | Dokumentacja i przegląd końcowy | NFR-8; aktualizacja docs/02–07 | E1–E5 | Dokumentacja zgodna z działaniem; wszystkie AC zaliczone |

Każdy etap powinien być wdrażalny i sprawdzalny osobno. Etapy E2 i E3 mogą być prowadzone równolegle po E1.

## 3. Wpływ na istniejący system
- **Pulpit/rachunki (docs/02):** trzecia karta, nowa akcja otwarcia, zmiana pasków podziału i etykiet; wyeliminowanie założenia „dokładnie 2 rachunki” (luka 9 w docs/07).
- **Przelew własny (docs/03):** nowy limit salda dla konta inwestycyjnego; bez zmian w idempotencji i walidacjach.
- **Historia (docs/02):** zmiana reguły RB-P4 („tylko przelewy własne”) – nowy typ wpisu.
- **Asystent (docs/04):** poszerzenie rozpoznawania rachunków (dziś stałe identyfikatory); przypadek 16 przestaje obowiązywać.
- **API (docs/05):** nowa operacja otwarcia rachunku; kontrole bez zmian.
- **Dane (docs/06):** nowe informacje o rachunku i naliczeniach; zaległe doby wymagają zapamiętania, za którą dobę naliczono odsetki.
- **Proces cykliczny:** pierwszy w systemie; wpływa na uruchamianie aplikacji i testowalność (czas).
- **Dane istniejące:** istniejące bazy mogą nie przyjąć nowych pól (brak migracji) – decyzja OQ-1.
- **Testy (`test/`):** nowe przypadki dla naliczania (w tym sterowanie „datą”), idempotencji, limitu, 3 rachunków.
- **Dokumentacja:** aktualizacja docs/02, 03, 04, 05, 06, 07 (luki 4, 9) po wdrożeniu.

## 4. Strategia weryfikacji
- Każdy etap oceniany względem kryteriów akceptacji AC-1…AC-15 ze spec.md.
- Naliczanie: tabela przypadków wzorcowych (np. 10 000,00 zł → 1,37 zł; 100,00 zł → 0,01 zł; 30,00 zł → 0 gr; limit salda; kapitalizacja przez 3 doby; rok przestępny; zmiana czasu).
- Idempotencja i odporność: scenariusze ponownego uruchomienia za tę samą dobę i po przerwie (EX-6, EX-7).
- Współbieżność: przelew w trakcie naliczania (EX-8) – brak błędów i brak naruszenia sald.
- Regresja: istniejące testy przelewu, asystenta i logowania nadal zaliczone; klient bez konta inwestycyjnego widzi zachowanie jak dziś.
- Dane testowe: klient demo z trzema rachunkami; konta o saldach granicznych (0, 36,49, 36,50 zł, tuż poniżej limitu, równe limitowi).
- Przegląd analityka: porównanie zachowania aplikacji z tabelami wyjątków EX-1…EX-9.

## 5. Ryzyka i działania ograniczające
| Id | Ryzyko | Wpływ | Prawdopodobieństwo | Działanie |
|---|---|---|---|---|
| PR-1 | Brak migracji schematu – istniejące bazy nie obsłużą nowych pól (R5) | Wysoki: aplikacja nie działa na starych bazach | Wysokie | Decyzja OQ-1 przed E1; opisać w dokumentacji sposób uruchomienia na nowej bazie |
| PR-2 | Brak mechanizmu zadań cyklicznych (R5) | Wysoki: odsetki nie naliczane, jeśli aplikacja nie jest uruchomiona | Wysokie | Decyzja OQ-5; naliczanie zaległych dób (Z8) jako zabezpieczenie |
| PR-3 | Podwójne lub pominięte naliczenie (R8) | Wysoki: błędne salda | Średnie | NFR-1, BR-5; testy AC-7, AC-8 |
| PR-4 | Niespójność UI/asystenta przy 3 rachunkach (R6) | Średni: błędne etykiety, pasek, filtr asystenta | Wysokie | E2 i E5; AC-12, AC-13 |
| PR-5 | Historia „zalana” odsetkami lub niejasny model wpisu (OQ-2) | Średni: pogorszenie czytelności | Niskie (1 wpis/dobę) | Wpis tylko dla odsetek > 0; decyzja OQ-2 |
| PR-6 | Małe salda nie zarabiają (R2) | Niski: niezadowolenie w demo | Wysokie | Świadoma akceptacja; komunikat w prezentacji (FR-13) |
| PR-7 | Przekroczenie limitu salda przez odsetki (OQ-6) | Średni: niejednoznaczne zachowanie | Niskie | Rozstrzygnięcie OQ-6 przed E3 |
| PR-8 | Interpretacja stawki jako oferty rzeczywistej (R7) | Niski | Średnie | Oznaczenie „Tryb demonstracyjny” (E5) |
| PR-9 | Dłuższe wykonanie operacji po długiej przerwie (NFR-4) | Niski/Średni | Niskie | Test z wieloma zaległymi dobami; ewentualny limit liczby dób do rozstrzygnięcia z architektem |

## 6. Pytania do architekta/developera
Prosimy o ocenę wykonalności i wskazanie preferowanych rozwiązań. Poniższe pytania nie narzucają rozwiązania.

Odpowiedzi architekta poniżej zostały **wygenerowane na potrzeby ćwiczenia AI-native SDLC** (symulacja odpowiedzi z ticketu JIRA); nie są rzeczywistą decyzją architekta. Odpowiedzi są celowo realistyczne i zawierają kompromisy oraz pytania zwrotne do analityka.

### A-1: Nowe informacje o rachunku przy braku migracji schematu (FR-1, OQ-1) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Dla demo dopuszczalna jest nowa, czysta baza; rodzaj rachunku staje się stałym atrybutem rachunku, a stawka 5% – parametrem produktu (jedna wartość dla rodzaju „inwestycyjny”), nie danymi każdego konta. Dla dwóch dotychczasowych kont rodzaj wynika z ich przeznaczenia. Automatyczna migracja istniejących baz nie jest warta kosztu w aplikacji demo.
- **Kompromis / pytanie zwrotne:** Dotychczasowe dane demo (salda, historia) zostaną utracone przy przejściu na nową bazę. Czy właściciel produktu to akceptuje? (→ spec A15, OQ-1)

### A-2: Mechanizm naliczania „raz na dobę” (FR-4, FR-5, OQ-5) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Aplikacja nie ma i nie powinna dostać harmonogramu zadań w tle (zmiana infrastruktury nieproporcjonalna do demo). Rekomendacja: naliczanie „leniwe” – przy pierwszym kontakcie klienta po zmianie doby (logowanie, pulpit, przelew) system nalicza wszystkie zaległe doby, każdą osobno i kolejno. Jeśli aplikacja nie działa o północy, nic się nie traci – zaległości są nadrabiane.
- **Kompromis / pytanie zwrotne:** Odsetki nie istnieją „fizycznie” do czasu wejścia klienta; przy długiej przerwie jednorazowo naliczanych jest wiele dób. Czy akceptowalny jest limit nadrabiania (propozycja: 366 dób na żądanie, reszta przy kolejnych)? (→ spec A14, OQ-11, PR-9)

### A-3: Idempotencja naliczania (BR-5, NFR-1) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Zasada „jedna doba – jedno konto – jedno naliczenie” będzie wymuszona przez bazę danych (unikalność pary konto + doba), a nie tylko przez logikę aplikacji. Ponowne lub równoległe uruchomienie za tę samą dobę kończy się bez duplikatu i bez błędu widocznego dla klienta.
- Brak pytań zwrotnych.

### A-4: Wpis odsetek w historii (FR-6, OQ-2) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Rekomendowany osobny typ wpisu „Odsetki” – tylko konto docelowe, bez rachunku źródłowego. Reguła integralności „dwa różne rachunki i kwota > 0” zostaje dla przelewów, a dla odsetek obowiązuje „kwota > 0 i konto docelowe”. Rozszerzanie istniejącego modelu przelewu o „sztuczne konto banku” odradzane (zaburza sumy i kontrolę salda).
- **Kompromis / pytanie zwrotne:** Zmieniają się reguły RB-D3 i RB-P4 oraz sposób prezentacji (np. „Bank → Konto inwestycyjne”). Przy limicie 25 pozycji odsetki (1 wpis/dobę) mogą wypychać przelewy z historii. Czy analityk akceptuje, czy potrzebne jest filtrowanie/oddzielne limity? (→ OQ-10, PR-5)

### A-5: Spójność z przelewami (EX-8, NFR-3) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Naliczenie jednej doby dla jednego konta wykonywane jest jako krótka, pojedyncza operacja atomowa na tych samych zasadach co przelew (ten sam limit oczekiwania 5 s). Przy kolejności „przelew, potem naliczenie” saldo bazowe liczone jest z salda na koniec poprzedniej doby, więc wynik jest deterministyczny.
- **Uwaga:** Do ustalenia z analitykiem, jak zdefiniować „saldo na koniec doby D−1” gdy dzień wcześniej były przelewy po naliczeniu – wymaga odtworzenia salda z historii lub zapamiętania salda końcowego (decyzja wewnętrzna architekta; wpływ na NFR-6 – zob. OQ-3).

### A-6: Testowanie logiki zależnej od czasu (AC-3…AC-8, BR-4) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Bieżąca data będzie dostarczana do logiki naliczania jako parametr (zegar podmienialny w testach), dzięki czemu testy symulują kolejne doby, rok przestępny i zmianę czasu bez czekania. Stawka dzienna = 5%/365 także w roku przestępnym (zgodnie z Z1).
- Brak pytań zwrotnych.

### A-7: Rozpoznawanie rodzaju rachunku w UI i asystencie (FR-10, FR-11) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Tak, wymagana jest przebudowa fragmentów ekranów: etykiety, pasek podziału i domyślny cel przelewu będą wynikać z rodzaju rachunku i liczby rachunków, a nie ze stałych pozycji. Asystent będzie rozpoznawał rachunki po rodzaju. Zakres: pulpit, okno przelewu, asystent; bez zmian w logowaniu.
- **Kompromis:** Przy zmianach UI rośnie ryzyko regresji w istniejących testach – proponowane rozszerzenie testów regresyjnych w E2 (→ PR-4).

### A-8: Miejsce wymuszenia maksymalnego salda (FR-12) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Reguła limitu będzie zaimplementowana w jednym wspólnym miejscu logiki biznesowej używanym zarówno przez przelew, jak i naliczanie (bez duplikacji), tak aby nie dało się jej obejść. Zachowanie po przekroczeniu przez odsetki – rekomendacja: dopisać do wysokości limitu, komunikat informacyjny przy koncie.
- **Pytanie zwrotne:** Wymagana decyzja biznesowa OQ-6 (pominąć całość vs. dopisać do limitu).

### A-9: Operacja otwarcia rachunku a wzorzec obsługi żądań (NFR-5, docs/05) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Mieści się w istniejącym wzorcu bez wyjątków: ta sama kontrola pochodzenia żądania, sesja, typ treści i kody błędów; autoryzacja obiektowa – klient otwiera konto tylko dla siebie. Jeden nowy punkt wejścia (otwarcie rachunku).
- Brak pytań zwrotnych.

### A-10: Szacunek pracochłonności i ryzyka nieujęte (ogół) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta (orientacyjnie, osobodni):** E0 – 0,5; E1 – 1,5; E2 – 2; E3 – 3; E4 – 1,5; E5 – 1; E6 – 1; razem ok. 10,5 (bez rezerwy; +20% na regresję). Największa niepewność: E3 (definicja salda na koniec doby, zaległe doby) i E2 (zmiany UI).
- **Dodatkowe ryzyko (nowe):** Naliczanie „leniwe” (A-2) wymaga ustalenia, które żądania je uruchamiają; przy braku wejścia klienta saldo w raporcie/asystencie bez wcześniejszego naliczenia byłoby nieaktualne – proponowane naliczanie przy każdym odczycie rachunków.

### A-11: Zgodność z AGENTS.md (Next.js) – ODPOWIEDZIANE
- [x] **Odpowiedź architekta:** Wyjątki nie są wymagane. Przed implementacją zespół zapozna się z dokumentacją w `node_modules/next/dist/docs/` (w tej wersji Next.js zmieniły się API i konwencje). Zadanie okresowe nie jest planowane (A-2), więc nie dotykamy mechanizmów harmonogramowania.
- Brak pytań zwrotnych.

### A-12: Saldo bazowe doby przy naliczaniu „leniwym” (BR-2, EX-6, OQ-12) – OTWARTE (z audytu bezpieczeństwa SEC-1)
- [ ] **Pytanie do architekta:** Jak zapewnić, że zaległe doby są naliczane od salda sprzed zmiany (wpłata/wypłata), a nie po niej? Czy każda zmiana salda konta inwestycyjnego (przelew, otwarcie) może najpierw naliczyć zaległe doby w tej samej operacji atomowej i czy zapamiętywane jest saldo końcowe doby? Jak to wpływa na E2/E3 i szacunek (A-10)?

### A-13: Źródło czasu i symulacja doby w demo (A-6, OQ-13) – OTWARTE (z audytu bezpieczeństwa SEC-3)
- [ ] **Pytanie do architekta:** Jak zagwarantować, że czas nigdy nie pochodzi z żądania klienta i że ewentualna symulacja doby (potrzebna do demo?) jest niedostępna z poziomu aplikacji poza wyłączoną domyślnie flagą środowiskową? Jak zabezpieczyć się przed naliczeniem za dobę z przyszłości przy błędnej dacie systemowej?

### Nowe pytania zwrotne do analityka/właściciela produktu (z odpowiedzi architekta)
- [ ] Z-1: Akceptacja utraty danych demo przy nowej bazie (A-1, OQ-1/A15).
- [ ] Z-2: Akceptacja naliczania „leniwego” i limitu 366 dób (A-2, OQ-11/A14).
- [ ] Z-3: Akceptacja zmiany reguł RB-D3/RB-P4 i prezentacji wpisu „Bank → Konto inwestycyjne” oraz wpływu na limit 25 pozycji (A-4, OQ-10).
- [ ] Z-4: Decyzja OQ-6 (odsetki przekraczające limit salda).
- [ ] Z-5: Ustalenie, czy odczyt rachunków ma zawsze wywoływać nadrobienie naliczeń (A-10). Uwaga z audytu (SEC-2): wtedy każdy odczyt może zajmować blokadę zapisu; do rozważenia naliczanie tylko przy zmianie doby.
- [ ] Z-6: Definicja salda bazowego doby i wymóg naliczania zaległych dób przed każdą zmianą salda konta inwestycyjnego (A-12, OQ-12; audyt SEC-1).
- [ ] Z-7: Czy do demo potrzebna jest symulacja doby i jak ją zabezpieczyć (A-13, OQ-13; audyt SEC-3).
- [ ] Z-8: Zakres śladu audytowego odsetek i uzgadnialność (minimalny ślad: konto, doba, kwota, czas, saldo przed/po; rejestrowanie zdarzeń bezpieczeństwa) (OQ-3; audyt SEC-4).

## 7. Wymagane decyzje i zależności zewnętrzne
- Właściciel produktu: potwierdzenie Z1–Z10 i A11–A13 (OQ-4); decyzja dot. limitu salda i komunikatu (OQ-6); wymóg audytu/identyfikatora odsetek (OQ-3); nazwa i numer nowego rachunku (OQ-7); potrzeba symulacji doby w demo (OQ-13); zakres śladu audytowego (OQ-3, Z-8).
- Architekt: decyzje A-1…A-13 (w szczególności OQ-1, OQ-2, OQ-5, OQ-12, OQ-13).
- Compliance (jeśli dotyczy): czy odsetki wymagają śladu audytowego i oznaczenia w historii (OQ-3).
- Brak zależności od zespołów zewnętrznych (aplikacja demonstracyjna, tylko PLN, bez integracji).

## 8. Kryteria gotowości do wdrożenia (Definition of Done – poziom biznesowy)
- Wszystkie kryteria akceptacji AC-1…AC-15 zaliczone.
- Pytania OQ-1…OQ-9 rozstrzygnięte lub świadomie odroczone przez właściciela produktu.
- Założenia Z1–Z10 i A11–A13 potwierdzone przez właściciela produktu.
- Dotychczasowe funkcje (logowanie, przelew, asystent) działają bez regresji.
- Dokumentacja docs/02–07 zaktualizowana.
- Specyfikacja i plan mają status `accepted` ustawiony przez właściciela produktu.

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|---|---|---|---|
| 0.1 | 2026-12-08 | Analityk systemowy | Pierwszy szkic planu na podstawie spec.md 0.1 |
| 0.2 | 2026-12-14 | Analityk systemowy | Dodano (wygenerowane) odpowiedzi architekta A-1…A-11 z ticketu JIRA, nowe pytania zwrotne Z-1…Z-5, szacunek pracochłonności; status in review; powiązanie ze spec.md 0.2 |
| 0.3 | 2026-12-14 | Analityk systemowy | Pytania z audytu bezpieczeństwa: nowe A-12 (saldo bazowe doby) i A-13 (źródło czasu, symulacja doby) do architekta; nowe Z-6…Z-8; uzupełnione E0, E3, pkt 7 i Z-5; powiązanie ze spec.md 0.3. Pytania pozostają otwarte |
