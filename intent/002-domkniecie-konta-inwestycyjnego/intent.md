# Intent: Domknięcie konta inwestycyjnego (ustalenia z oceny implementacji intentu 001)
Autor: Analityk systemowy (na podstawie oceny LLM-as-a-judge z 2026-12-14). Wersja: 0.1. Status: draft. Data: 2026-12-14.
Id: 002-domkniecie-konta-inwestycyjnego. Powiązane: intent/001-konto-inwestycyjne (intent 0.2, spec 0.3, plan 0.3, test-scenarios 0.1), docs/02–07.

## Problem
Konto inwestycyjne z intentu 001 jest zaimplementowane i przechodzi wszystkie testy automatyczne (48 z 48), ale ocena implementacji wskazała sześć niedomkniętych kwestii (J-1…J-6). Werdykt: „zatwierdzone warunkowo”. Bez ich zamknięcia funkcji nie można uznać za gotową do wdrożenia: dokumenty nie są zatwierdzone, część kryteriów akceptacji nie ma weryfikacji w interfejsie, a część zmian w kodzie nie jest opisana. Skutek biznesowy: ryzyko przeróbek, gdy właściciel produktu zdecyduje inaczej niż przyjęła implementacja, oraz brak pewności, że klient widzi poprawną kartę konta i stawkę demo.

## Oczekiwany rezultat
- Intent 001 (intent, spec, plan) ma rozstrzygnięte decyzje właściciela produktu i status `accepted`; zachowanie w dokumentach jest zgodne z kodem.
- Kryteria AC-13 i AC-15 są weryfikowane automatycznym testem interfejsu.
- Zmiany pomocnicze w kodzie (J-3) są opisane w dokumentacji.
- Decyzje dotyczące zapisu przy odczycie (J-4), limitu historii (J-5) i zakresu audytu (J-6) są podjęte i zapisane.
- Kryteria sukcesu: ponowna ocena sędziego daje werdykt „zatwierdzone” (brak ustaleń średnich i wyższych); cała pula testów (`node --test`) przechodzi.

## Zakres
- W zakresie:
  - J-1: zamknięcie pytań otwartych z intentu 001: OQ-3, OQ-4 (Z1–Z10, A11–A15), OQ-6, OQ-7, OQ-9, OQ-10, OQ-11 oraz Z-1…Z-8 z planu; ujednolicenie spec (EX-5, AC-10, FR-12) z zachowaniem „dopisz odsetki do limitu” (OQ-6); ustawienie `accepted` przez właściciela produktu.
  - J-2: automatyczny test interfejsu dla AC-13 (3 rachunki: etykiety, pasek podziału, domyślny cel przelewu) i AC-15 (stawka 5% rocznie i „Tryb demonstracyjny”), a także dla dialogu otwarcia konta.
  - J-3: udokumentowanie zmian pomocniczych: rozpoznawanie błędu biznesowego po nazwie w `lib/http.js`, zmienna `BRZEG_DIST_DIR` w `next.config.mjs`, wpis `.next-test-*` w `.gitignore` (docs/05 i plan).
  - J-4: świadoma decyzja, że odczyt pulpitu i logowanie mogą zapisywać dane (naliczanie odsetek), z oceną wpływu na blokadę zapisu.
  - J-5: decyzja o wspólnym limicie 25 wpisów historii dla przelewów i odsetek.
  - J-6: decyzja, czy minimalny ślad audytowy odsetek wystarcza.
- Poza zakresem: nowa funkcjonalność konta (stawka, okres, zamykanie, wiele kont), przelewy zewnętrzne, podatek, migracja istniejących baz, harmonogram zadań w tle, zmiana reguł naliczania.

## Dotknięci użytkownicy i systemy
- Role: właściciel produktu (decyzje, akceptacja), analityk systemowy (dokumenty, test akceptacyjny), architekt/zespół techniczny (test interfejsu, zmiany pomocnicze), compliance (J-6), klient detaliczny (bez zmian zachowania, chyba że decyzje J-1/J-5 je zmienią).
- Dokumenty: `intent/001-konto-inwestycyjne/{intent,spec,plan,test-scenarios}.md`, docs/05 (API, błędy), docs/02 (historia), docs/06 (audyt/model danych), docs/07.
- Moduły: `app/bank-ui.js` i `lib/presentation.js` (objęte testem interfejsu), `lib/http.js`, `next.config.mjs`, `.gitignore`, `test/`; ewentualnie `lib/bank.js` tylko jeśli decyzje J-1/J-5/J-6 zmienią zachowanie.

## Stan obecny (fakty z oceny implementacji i kodu)
- Testy: 48 z 48 przechodzą, w tym test HTTP przez serwer Next (`test/api.test.js`). Testy interfejsu nie istnieją; sprawdzane są tylko funkcje pomocnicze (`allocationSegments`, `defaultTransferPair`, `formatDay`).
- Spec 0.3 i plan 0.3 mają status „in review”; w kodzie przyjęto rekomendacje architekta: odsetki ponad limit dopisywane do limitu (OQ-6), nazwa „Konto inwestycyjne” i losowe 4 cyfry (OQ-7), minimalny ślad audytowy (konto, doba, kwota, saldo przed/po, czas księgowania), limit 366 dób na żądanie (OQ-11).
- Odczyt pulpitu i logowanie uruchamiają naliczanie, czyli zapis, jeśli zmieniła się doba (`accrueUser` w `lib/bank.js`). Blokada zapisu jest krótka (SQLite, limit oczekiwania 5 s).
- Historia ma limit 25 wpisów wspólnie dla przelewów i odsetek.
- `lib/http.js` rozpoznaje błąd biznesowy także po `error.name`; `next.config.mjs` pozwala zmienić katalog budowania; `.gitignore` ma wpis `.next-test-*`. Zmiany służą testowi HTTP i nie występują w dokumentach.
- Rozbieżności docs vs kod w obszarach konta inwestycyjnego: nie wykryto (docs/02–06). Zmiany w docs/07 nie były czytane szczegółowo.

## Ograniczenia
- Nie zmieniać reguł naliczania i zasad kwot (grosze, saldo ≥ 0, limit 9 999 999,99 zł) bez decyzji właściciela produktu.
- Standardy repozytorium: logika w `lib/`, HTTP w `app/api/`, testy w `test/` (`node --test`); przed użyciem funkcji Next.js lektura `node_modules/next/dist/docs/` (AGENTS.md).
- Wybór narzędzia do automatycznego testu interfejsu to decyzja techniczna; nowa zależność wymaga zgody (nowe biblioteki: wersja opublikowana co najmniej 7 dni temu, bez wersji pływających).
- Test interfejsu nie może zmieniać danych demo ani wymagać dostępu do sekretów; musi działać na izolowanej bazie (`BRZEG_DB_PATH`, `:memory:` lub plik tymczasowy).
- Dokumenty mogą otrzymać status `accepted` wyłącznie od właściciela produktu.

## Założenia i ryzyka
Założenia (do potwierdzenia):
- Z1: Decyzje J-1 zapadną zgodnie z rekomendacjami architekta; jeśli nie, zakres wzrośnie o zmiany w kodzie i testach.
- Z2: Zmiany pomocnicze J-3 zostają w kodzie (decyzja użytkownika: „udokumentować”).
- Z3: Test interfejsu będzie automatyczny (decyzja użytkownika); ręczny test akceptacyjny wg TC-048…055 może uzupełniać, ale go nie zastępuje.
- Z4: Zapis przy odczycie (J-4) i wspólny limit historii (J-5) pozostają, jeśli właściciel produktu ich nie zmieni.

Ryzyka:
- R1: automatyczny test interfejsu wymaga nowego narzędzia (np. przeglądarki sterowanej skryptem) i wydłuża czas testów oraz zwiększa złożoność środowiska.
- R2: decyzja właściciela inna niż w kodzie (np. „pominąć odsetki ponad limit”) wymusi zmianę logiki naliczania i testów TC-031.
- R3: zmiana limitu historii (J-5, np. osobne limity lub filtrowanie) zmieni docs/02, API i testy historii.
- R4: opóźnienie decyzji właściciela blokuje status `accepted` i wdrożenie.

## Pytania otwarte
- [ ] Czy właściciel produktu potwierdza Z1–Z10 oraz A11–A15 z intentu 001, w tym stawkę 5%/365 także w roku przestępnym i limit 9 999 999,99 zł? (właściciel: właściciel produktu)
- [ ] OQ-6: odsetki ponad limit – dopisać do limitu (stan obecny) czy pominąć całość? Jaki komunikat po osiągnięciu limitu? (właściciel: właściciel produktu)
- [ ] OQ-7: nazwa i sposób nadawania 4 ostatnich cyfr nowego rachunku (dziś „Konto inwestycyjne”, losowe cyfry). (właściciel: analityk / właściciel produktu)
- [ ] OQ-10 i J-5: akceptacja wpisu „Bank → Konto inwestycyjne” oraz wspólnego limitu 25 wpisów historii, czy potrzebny jest osobny limit lub filtr? (właściciel: analityk / właściciel produktu)
- [ ] OQ-11 i J-4: akceptacja naliczania „leniwego” (przy logowaniu, odczycie, przelewie), limitu 366 dób i zapisu przy odczycie. (właściciel: właściciel produktu / architekt)
- [ ] OQ-3 i J-6: czy minimalny ślad audytowy wystarcza i czy rejestrować zdarzenia bezpieczeństwa (otwarcie konta, błędy naliczania)? (właściciel: właściciel produktu / compliance)
- [ ] OQ-9: czy pytanie asystenta o „ostatnią operację” ma uwzględniać odsetki (dziś są pomijane)? (właściciel: analityk)
- [ ] Z-1 (z planu 001): akceptacja utraty danych demo przy uruchomieniu na nowej bazie (OQ-1/A15). (właściciel: właściciel produktu)
- [ ] J-2: jakie narzędzie do automatycznego testu interfejsu i jak uruchamiane w `node --test`/CI? (właściciel: architekt)
- [ ] J-3: gdzie dokładnie opisać zmiany pomocnicze (docs/05 i/lub plan)? (właściciel: analityk)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|--------|------|-------|--------|
| 0.1 | 2026-12-14 | Analityk systemowy | Pierwszy szkic na podstawie oceny implementacji intentu 001 (ustalenia J-1…J-6) |
