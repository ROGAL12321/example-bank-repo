---
name: scenariusze-testowe
description: Tworzy scenariusze testowe dla planowanej zmiany na podstawie intent.md, spec.md, plan.md (intent/NNN-slug/) oraz ticketu z jira-tasks/NNN-slug.md. Uwzględnia przypadki brzegowe, wpływ innych modułów na zmianę oraz potencjalny wpływ zmiany na inne części aplikacji (regresja). Użyj, gdy użytkownik chce przygotować scenariusze testowe / plan testów dla zmiany.
argument-hint: "[numer lub slug intentu, np. 001]"
model: opus
triggers:
  - user
  - model
---

# Scenariusze testowe dla planowanej zmiany

Skill buduje zestaw scenariuszy testowych dla **planowanej** zmiany (jeszcze niezaimplementowanej), śledzalnych do wymagań, z naciskiem na przypadki brzegowe i analizę wpływów w obie strony (co wpływa na zmianę, na co wpływa zmiana).

## Model i effort
- Skill działa na modelu `opus` (alias na najnowszy Claude Opus, najwyższy dostępny model rodziny Claude w Devinie).
- Pracuj z **maksymalnym effortem**: nie skracaj analizy, każdą regułę biznesową i każde kryterium akceptacji pokryj scenariuszem, wątpliwości weryfikuj w kodzie.
- Frontmatter nie pozwala ustawić effortu. Jeśli sesja nie działa na wysokim effort, przypomnij użytkownikowi o przełączeniu (`Opt+T` w macOS) przed kontynuacją.

## Wejście
- Numer lub slug intentu (np. `001`). Jeśli brak, wylistuj `intent/` i zapytaj.
- Źródła (tylko odczyt): `intent/NNN-slug/intent.md`, `spec.md`, `plan.md`, `jira-tasks/NNN-slug.md`, opcjonalnie `intent/NNN-slug/security-audit.md`, `docs/` (zwłaszcza model danych, API, reguły, otwarte pytania i luki), `app/`, `lib/`, `test/`, `AGENTS.md`, `README.md`.
- Jeśli brakuje któregoś dokumentu, pracuj na tym, co jest, i zaznacz ograniczenie w dokumencie wynikowym.
- Przy ocenie rozwiązań frameworka przeczytaj odpowiedni przewodnik w `node_modules/next/dist/docs/` (wymóg z `AGENTS.md`).

## Styl
- Język polski, dla analityka systemowego w banku; terminy techniczne wyjaśniaj krótko.
- Skupiaj się na **zachowaniu systemu** (co i dlaczego), nie na implementacji. Scenariusze w formie: warunki wstępne, dane testowe, kroki, oczekiwany rezultat.
- Odróżniaj **fakty** (dokumenty/kod, ze wskazaniem źródła) od **założeń** (oznaczaj „ZAŁOŻENIE”). Niczego nie wymyślaj; luki w wymaganiach trafiają do pytań otwartych.
- Nie zmieniaj kodu aplikacji, `docs/` ani istniejących testów. Nie wykonuj `git commit`.
- Przed zapisem jakiegokolwiek pliku pytaj o zgodę.

## Przebieg
1. Wczytaj intent, spec, plan, ticket i źródła równolegle. Zbuduj listę **elementów do pokrycia**: reguły biznesowe (BR), kryteria akceptacji (AC), wymagania niefunkcjonalne (NFR), przepływy, walidacje, stany i przejścia, dane, role, integracje, etapy planu.
2. **Mapa wpływów** – sprawdź w kodzie i docs/:
   - **Wpływ INNYCH modułów NA zmianę** (zależności wejściowe): dane/serwisy/komponenty, z których zmiana korzysta; współdzielone walidacje, limity, salda, uprawnienia, sesje, konfiguracja; kolejność operacji; stany zależne od innych funkcji.
   - **Wpływ ZMIANY NA inne części aplikacji** (zależności wyjściowe, regresja): modyfikowane lub współdzielone funkcje, schemat danych, kontrakty API, listy/raporty/dashboardy sumujące dane, historia operacji, powiadomienia, uprawnienia, nawigacja/UI, testy już istniejące, które mogą przestać przechodzić.
   - Każdą zależność oznacz źródłem (plik/fragment) lub „ZAŁOŻENIE”.
3. **Techniki projektowania** – dla każdego elementu zastosuj, gdzie dotyczy: klasy równoważności, wartości brzegowe, tablice decyzyjne, przejścia stanów, scenariusze negatywne, uprawnienia (każda rola + brak sesji), dane (puste, null, bardzo długie, znaki specjalne, polskie znaki).
4. **Przypadki brzegowe – lista kontrolna** (pomiń nieistotne, zaznacz „nie dotyczy”):
   - Kwoty: 0, ujemne, minimalna/maksymalna, granica ±1 grosz, zaokrąglenia, więcej niż 2 miejsca po przecinku, bardzo duże wartości, waluta.
   - Saldo i limity: dokładnie równe saldu/limitowi, o grosz więcej, saldo zero, limity dzienne/miesięczne na granicy okresu (północ, zmiana miesiąca, rok przestępny, strefy czasowe).
   - Współbieżność: podwójne kliknięcie/ponowienie żądania, dwa równoległe zlecenia na to samo saldo, wyścig (race condition), idempotentność, przerwanie w środku operacji (spójność danych).
   - Dane: brak wymaganych pól, nieistniejący identyfikator, cudzy zasób (dostęp do cudzych danych), zduplikowane dane, nieobsługiwane formaty.
   - Stany: zablokowane/zamknięte/nieaktywne konto, klient bez produktu, pierwszy raz vs kolejny raz, przejścia niedozwolone.
   - Sesja i uprawnienia: wygasła sesja w trakcie operacji, brak uprawnień, zmiana roli.
   - Błędy: niedostępność integracji, timeout, częściowy sukces, komunikaty błędów (bez ujawniania szczegółów technicznych).
   - UI: odświeżenie strony, przycisk wstecz, wielokrotne zakładki, urządzenia mobilne, dostępność (a11y), formatowanie liczb/dat PL.
   - Audyt: ślad operacji, brak danych wrażliwych w logach.
   - Wymagania z `security-audit.md` (jeśli istnieje): każde ustalenie SEC-n ma mieć przynajmniej jeden scenariusz.
5. Nadaj każdemu scenariuszowi: Id (`TC-001`…), typ (pozytywny / negatywny / brzegowy / regresja / integracyjny / bezpieczeństwo / niefunkcjonalny), priorytet (P1 krytyczny … P4 niski, wg ryzyka biznesowego), poziom (UAT / systemowy / integracyjny / API / jednostkowy – rekomendacja), automatyzacja (tak/nie/do oceny) i **powiązanie z wymaganiami** (BR/AC/NFR/etap planu/SEC).
6. Zbuduj **macierz pokrycia** (wymaganie → scenariusze). Elementy bez scenariusza wypisz jawnie jako lukę. Wypisz też scenariusze „osierocone” (bez wymagania) jako sygnał luki w spec.
7. Zidentyfikuj **luki i niejasności** w intent/spec/plan/tickecie utrudniające testowanie (brak oczekiwanego wyniku, brak komunikatu błędu, brak granicy limitu) i zapisz jako pytania otwarte.
8. Przed zapisem zapytaj o zgodę: ścieżka `intent/NNN-slug/test-scenarios.md` i powód. Jeśli użytkownik nie chce pliku, wypisz wynik w odpowiedzi.
9. Podsumuj w odpowiedzi: liczba scenariuszy wg typu i priorytetu, pokrycie wymagań, 3 najważniejsze ryzyka regresji, główne luki/pytania, następny krok.

## Wersjonowanie
- Plik: `intent/NNN-slug/test-scenarios.md`. Nagłówek: `Wersja` (`0.1` szkic) i `Status` (`draft` | `in review` | `accepted`). Nowy dokument zawsze `0.1` / `draft`; nie ustawiaj `accepted` samodzielnie.
- Aktualizacja: edytuj plik, podbij wersję, dopisz wpis w „Historia zmian”, wskaż wersje intentu/spec/plan/ticketu, na których oparto scenariusze. Przy zmianie źródeł oznacz scenariusze nieaktualne.

## Szablon test-scenarios.md

```markdown
# Scenariusze testowe: <tytuł zmiany>
Autor: <rola>. Wersja: 0.1. Status: draft. Data: <RRRR-MM-DD>.
Id: NNN-slug. Oparto na: intent (wersja X), spec (wersja Y), plan (wersja Z), ticket (<klucz/wersja>).

## 1. Cel i zakres testów
- Cel, co jest w zakresie, co poza zakresem, ograniczenia (brakujące dokumenty).

## 2. Streszczenie
<Liczba scenariuszy wg typu i priorytetu, pokrycie, główne ryzyka, rekomendacja.>

## 3. Mapa wpływów
### 3.1 Wpływ innych modułów na zmianę
| Moduł / część aplikacji | Zależność (co zmiana od niego bierze) | Ryzyko dla zmiany | Źródło | Scenariusze |
### 3.2 Wpływ zmiany na inne części aplikacji (regresja)
| Moduł / część aplikacji | Potencjalna zmiana zachowania | Ryzyko | Źródło | Scenariusze |

## 4. Dane testowe i środowisko
| Id danych | Opis (rola, saldo, stan konta, itp.) | Użycie |

## 5. Scenariusze testowe
### TC-001: <tytuł>
- Typ / priorytet / poziom / automatyzacja:
- Powiązania: BR-x, AC-y, NFR-z, SEC-n, etap planu
- Warunki wstępne:
- Dane testowe:
- Kroki:
  1. ...
- Oczekiwany rezultat:
- Uwagi (źródło, ZAŁOŻENIE):

## 6. Przypadki brzegowe (podsumowanie)
| Obszar | Przypadek | Scenariusz |

## 7. Macierz pokrycia
| Wymaganie (BR/AC/NFR/SEC/etap) | Scenariusze | Uwagi |
Luki: <wymagania bez scenariusza>

## 8. Regresja – rekomendowany zestaw
<Istniejące funkcje/testy do ponownego uruchomienia i dlaczego.>

## 9. Założenia
- ZAŁOŻENIE: ...

## 10. Pytania otwarte
- [ ] <pytanie> (właściciel odpowiedzi: biznes / analityk / architekt / tester)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
```
