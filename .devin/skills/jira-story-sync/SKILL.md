---
name: jira-story-sync
description: Wykrywa zmiany w intent.md, spec.md i plan.md (intent/NNN-slug/) względem wersji, na której oparto istniejący ticket w jira-tasks/NNN-slug.md, i aktualizuje ten ticket (treść Story, status analizy, linki, historia zmian). Wersja przykładowa/treningowa – nie łączy się z JIRA ani żadnym MCP. Użyj, gdy użytkownik zmienił intent/spec/plan i chce zsynchronizować zadanie JIRA.
---

# Synchronizacja ticketu JIRA ze zmianami w intent/spec/plan (wersja treningowa)

Skill porównuje aktualny stan dokumentów analizy z treścią ticketu `jira-tasks/NNN-slug.md` (utworzonego przez skill `jira-story`) i **aktualizuje ten plik**. Nie wywołuje JIRA ani MCP – zaktualizowaną treść użytkownik wkleja do JIRA ręcznie.

## Wejście
- Wskazanie ticketu/intentu (numer lub slug, np. `001`). Jeśli brak – wylistuj `jira-tasks/` i zapytaj.
- Źródła (tylko odczyt): `intent/NNN-slug/intent.md`, `spec.md`, `plan.md`, `jira-tasks/NNN-slug.md`, historia git tych plików (`git log`, `git diff` – wyłącznie odczyt).
- Jeśli ticket nie istnieje – wskaż skill `jira-story` i zakończ.
- Jeśli któryś dokument ma status `rejected`/`superseded` – ostrzeż i zapytaj, czy kontynuować.

## Styl
- Język polski, dla analityka systemowego; zwięźle, bez kodu i decyzji technicznych.
- Fakty z dokumentów; niczego nie wymyślaj. Zmiany w ticketcie muszą wynikać z różnic w dokumentach.
- Zmieniaj tylko to, co się zmieniło – nie przepisuj ticketu od nowa i nie ruszaj pól uzupełnionych ręcznie przez użytkownika (Projekt, Epik, Priorytet, Etykiety, Story points) ani zaznaczonych pól DoR/pytań, chyba że dokument źródłowy jasno to zmienia.

## Przebieg
1. Wczytaj ticket i dokumenty (równolegle). Z sekcji „Status analizy” w ticketcie odczytaj wersje i statusy, na których ticket był oparty; z nagłówków dokumentów – wersje i statusy aktualne.
2. Wykryj zmiany:
   - **Wersje/statusy:** porównaj wersję i status każdego z trzech dokumentów (tabela w ticketcie vs nagłówki).
   - **Treść:** jeśli wersje się różnią lub są wątpliwości – porównaj treść z poprzednim stanem przez `git log`/`git diff` (odczyt) od daty/wersji ticketu; uwzględnij też niezacommitowane zmiany (`git status`, `git diff`). Skup się na sekcjach mapowanych na ticket (tabela niżej).
   - Jeśli nic się nie zmieniło – poinformuj i zakończ bez zapisu.
3. Zmapuj zmiany na sekcje ticketu:

| Źródło | Sekcja ticketu |
|---|---|
| intent: Problem, Oczekiwany rezultat | Kontekst i cel; Opis (Jako/chcę/aby) |
| intent/spec: Zakres | Zakres |
| spec §7 Reguły biznesowe | Reguły biznesowe |
| spec §11 Kryteria akceptacji | Kryteria akceptacji |
| plan §2, §5, §7 | Zależności i ryzyka |
| spec §13, plan §6, intent „Pytania otwarte” | Pytania otwarte |
| plan §8 | Definition of Done |
| nagłówki dokumentów | Status analizy, Linki, Definition of Ready |

4. Przygotuj podsumowanie zmian (do odpowiedzi): co dodano / zmieniono / usunięto, w której sekcji, z którego dokumentu. Pytania otwarte rozstrzygnięte w dokumentach oznacz `[x]` z krótką adnotacją (decyzja), nowe dopisz. Kryteria akceptacji zachowują identyfikatory; usunięte oznacz jako „usunięte w spec X.Y”, nie numeruj ponownie.
5. Zaktualizuj ticket:
   - treść zmienionych sekcji,
   - **Status analizy**: etap ogólny (wg najniższego statusu dokumentów; nie ustawiaj `accepted` samodzielnie), tabela wersji/statusów, stan na dzień, ocena architekta, liczba otwartych pytań, kolejny krok,
   - **Definition of Ready**: odhacz tylko to, co potwierdzają statusy dokumentów (`accepted`) i brak pytań blokujących,
   - **Linki**: sprawdź, czy ścieżki nadal istnieją; zachowaj format URL-i z ticketu,
   - nagłówek: podbij `Wersja` ticketu (drobna zmiana treści `0.1`→`0.2`; zmiana zakresu w dokumentach → kolejna wersja główna) i `Data`,
   - dodaj lub zastąp sekcję **„Zmiany względem poprzedniej wersji”** (krótka lista) pod nagłówkiem,
   - wpis w „Historia zmian” (wersja, data, autor, zmiana oraz wersje dokumentów źródłowych).
6. Zapytaj o zgodę na modyfikację `jira-tasks/NNN-slug.md` (wymóg repozytorium): podaj plik i krótkie podsumowanie zmian. Dopiero po zgodzie zapisz.
7. Podsumuj: co zmieniono, nowy etap/status analizy, nowe pytania, kolejny krok (ręczne wklejenie do JIRA, np. aktualizacja opisu i komentarz o zmianach).

## Zasady
- Modyfikuj wyłącznie pliki w `jira-tasks/`. Nie zmieniaj intent/spec/plan, kodu ani `docs/`; nie wykonuj `git commit`/`push`.
- Jeśli dokumenty są ze sobą sprzeczne (np. spec nie zgadza się z intentem) – nie rozstrzygaj sam; opisz rozbieżność w ticketcie jako pytanie otwarte i w odpowiedzi.
- Nie wywołuj narzędzi MCP/JIRA – to wersja treningowa; przypomnij, że zmiany trzeba przenieść do JIRA ręcznie.
