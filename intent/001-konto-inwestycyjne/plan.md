# Plan implementacji: Konto inwestycyjne z odsetkami naliczanymi dziennie (5% rocznie)
Autor: Analityk systemowy. Wersja: 0.1. Status: draft. Data: 2026-12-08.
Id: 001-konto-inwestycyjne. Specyfikacja: spec.md (wersja 0.1).

## 1. Podejście (poziom koncepcyjny)
Zmiana dotyka trzech niezależnych obszarów: (a) nowy rodzaj rachunku i jego otwarcie, (b) obsługa trzech rachunków w całej aplikacji (pulpit, przelew, asystent), (c) proces naliczania odsetek – nowy dla systemu, bo dziś nic nie dzieje się bez żądania użytkownika. Proponuję dostarczać w kolejności, która daje wartość i ogranicza ryzyko:
1. Najpierw fundament (rodzaj rachunku, otwarcie, obsługa 3 rachunków), bo bez niego nic nie da się pokazać.
2. Potem sama reguła naliczania, weryfikowalna na danych testowych.
3. Na końcu prezentacja odsetek w historii, asystent i oznaczenia demo.
Etapy 1–2 niosą największe ryzyko techniczne (zmiana struktury danych bez migracji, proces cykliczny) – dlatego pytania do architekta (pkt 6) powinny zostać rozstrzygnięte przed startem.

## 2. Etapy
| Etap | Cel | Zakres (wymagania ze spec) | Zależności | Rezultat weryfikowalny |
|---|---|---|---|---|
| E0 | Rozstrzygnięcie decyzji przed startem | OQ-1, OQ-2, OQ-3, OQ-4, OQ-5, OQ-6, OQ-7 | Właściciel produktu, architekt | Decyzje zapisane w spec.md (wersja 1.0); zatwierdzone założenia Z1–Z10, A11–A13 |
| E1 | Nowy rodzaj rachunku i otwarcie konta | FR-1, FR-2, FR-3, BR-10, NFR-5 | E0 (OQ-1, OQ-7) | AC-1, AC-2: klient otwiera jedno konto, saldo 0,00 zł |
| E2 | Obsługa trzech rachunków w UI i przelewie | FR-7, FR-8, FR-10, FR-12 (wpłata ponad limit), BR-7, BR-11 | E1 | AC-9, AC-11, AC-13: wpłata i wypłata działają, saldo łączne, pasek i etykiety poprawne |
| E3 | Naliczanie odsetek (reguła i księgowanie) | FR-4, FR-5, FR-12 (zatrzymanie naliczania), BR-1…BR-6, BR-9, NFR-1…NFR-4 | E1; E0 (OQ-5, OQ-6) | AC-3…AC-8, AC-10: poprawne kwoty, brak dubli, zaległe doby, zatrzymanie na limicie |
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
- [ ] A-1: Jak najlepiej wprowadzić nowe informacje o rachunku (rodzaj, stawka) i o naliczeniach przy braku migracji schematu? Czy dopuszczalne jest wymaganie nowej bazy dla demo? (FR-1, OQ-1)
- [ ] A-2: Jaki mechanizm powinien odpowiadać za naliczanie „raz na dobę” w tej architekturze aplikacji? Co jeśli aplikacja nie działa o północy – czy wystarczy naliczanie zaległości przy pierwszym użyciu? (FR-4, FR-5, OQ-5)
- [ ] A-3: Jak zagwarantować idempotencję naliczania za dobę przy restartach i równoległych uruchomieniach? (BR-5, NFR-1)
- [ ] A-4: Jak ująć wpis odsetek w historii, skoro dziś każdy wpis ma dwa różne rachunki? Czy lepiej rozszerzyć istniejący model, czy wprowadzić osobny typ wpisu? Jaki jest wpływ na ograniczenia integralności? (FR-6, OQ-2)
- [ ] A-5: Jak zapewnić spójność naliczania z przelewami (współbieżność, limit oczekiwania 5 s)? (EX-8, NFR-3)
- [ ] A-6: Jak testować logikę zależną od czasu (kolejne doby, rok przestępny, zmiana czasu) bez czekania? (AC-3…AC-8, BR-4)
- [ ] A-7: Jak rozpoznawać rodzaj rachunku w UI i asystencie zamiast stałych identyfikatorów? Czy zmiana wymaga przebudowy ekranów? (FR-10, FR-11)
- [ ] A-8: Gdzie powinna być wymuszona reguła maksymalnego salda (przelew, naliczanie), aby nie dało się jej obejść? (FR-12)
- [ ] A-9: Czy docelowa operacja otwarcia rachunku mieści się w istniejącym wzorcu obsługi żądań (kontrola pochodzenia, sesja, obsługa błędów) bez wyjątków? (NFR-5, docs/05)
- [ ] A-10: Szacunek pracochłonności per etap oraz ryzyka techniczne nieujęte powyżej.
- [ ] A-11: Zgodność z wymogiem AGENTS.md (przed użyciem funkcji Next.js lektura `node_modules/next/dist/docs/`) – czy planowane zmiany w warstwie Next.js (nowy endpoint, ewentualne zadanie okresowe) wymagają wyjątków?

## 7. Wymagane decyzje i zależności zewnętrzne
- Właściciel produktu: potwierdzenie Z1–Z10 i A11–A13 (OQ-4); decyzja dot. limitu salda i komunikatu (OQ-6); wymóg audytu/identyfikatora odsetek (OQ-3); nazwa i numer nowego rachunku (OQ-7).
- Architekt: decyzje A-1…A-11 (w szczególności OQ-1, OQ-2, OQ-5).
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
