---
name: security-audit
description: Robi audyt bezpieczeństwa planowanych zmian w repozytorium Kodu na podstawie intent.md, spec.md i plan.md (intent/NNN-slug/) oraz istniejącego kodu i docs/. Zwraca raport z ustaleniami, ryzykiem i rekomendacjami (bez zmian w kodzie). Użyj, gdy użytkownik chce sprawdzić bezpieczeństwo planowanej zmiany przed implementacją.
argument-hint: "[numer lub slug intentu, np. 001]"
model: opus
triggers:
  - user
  - model
---

# Security audit planowanych zmian

Skill ocenia **planowaną** zmianę (jeszcze niezaimplementowaną) pod kątem bezpieczeństwa i wskazuje luki w intencie, specyfikacji i planie oraz miejsca w obecnym kodzie, które zmiana dotknie.

## Model i effort
- Skill działa na modelu `opus` (alias na najnowszy Claude Opus, najwyższy dostępny model rodziny Claude w Devinie).
- Pracuj z **maksymalnym effortem**: nie skracaj analizy, sprawdzaj każdy przepływ, wątpliwości weryfikuj w kodzie.
- Frontmatter nie pozwala ustawić effortu. Jeśli sesja nie działa na wysokim effort, przypomnij użytkownikowi o przełączeniu (`Opt+T` w macOS) przed kontynuacją.
- Aktualny ranking modeli: https://llmleaderboard.com/ (zmiana modelu = zmiana pola `model` w tym pliku).

## Wejście
- Numer lub slug intentu (np. `001`). Jeśli brak, wylistuj `intent/` i zapytaj.
- Źródła (tylko odczyt): `intent/NNN-slug/intent.md`, `spec.md`, `plan.md`, `docs/` (zwłaszcza `05-api-i-bezpieczenstwo.md`, `06-model-danych.md`, `07-otwarte-pytania-i-luki.md`), `app/`, `lib/`, `test/`, `AGENTS.md`, `README.md`.
- Jeśli brakuje `spec.md`/`plan.md`, audytuj to, co jest, i zaznacz ograniczenie w raporcie.

## Styl
- Język polski, dla analityka systemowego w banku; terminy techniczne wyjaśniaj krótko (np. „IDOR – dostęp do cudzych danych przez podmianę identyfikatora”).
- Opisuj **ryzyko i jego skutek biznesowy** oraz wymaganie, które je ogranicza. Nie pisz kodu poprawek.
- Odróżniaj **fakty** (kod/docs, ze wskazaniem pliku) od **założeń** (oznaczaj „ZAŁOŻENIE”). Niczego nie wymyślaj; luki trafiają do pytań otwartych.
- Nie zmieniaj kodu aplikacji ani `docs/`. Nie wykonuj `git commit`.

## Zakres kontroli
Dla każdej zmiany sprawdź (pomiń obszary nieistotne, zaznacz „nie dotyczy”):
1. **Uwierzytelnianie i sesje** – logowanie, tokeny, wygasanie, reset dostępu.
2. **Autoryzacja** – role, dostęp do cudzych zasobów (IDOR), separacja klientów, uprawnienia nowych operacji.
3. **Walidacja danych wejściowych** – kwoty, identyfikatory, formaty, wstrzyknięcia (SQL/HTML/skrypty), limity rozmiaru.
4. **Logika biznesowa i nadużycia** – obejście limitów, race condition (podwójne zlecenie), ujemne/zerowe kwoty, zaokrąglenia, idempotentność, kolejność operacji.
5. **Dane wrażliwe i prywatność** – dane osobowe, numery rachunków, minimalizacja, maskowanie, retencja, RODO.
6. **Audyt i monitoring** – ślad operacji, logi bez danych wrażliwych, wykrywanie nadużyć.
7. **Konfiguracja i sekrety** – klucze, zmienne środowiskowe, nagłówki bezpieczeństwa, CORS, CSRF.
8. **Zależności i platforma** – nowe biblioteki, znane podatności, zgodność z wersją Next.js z `AGENTS.md` (przeczytaj odpowiedni przewodnik w `node_modules/next/dist/docs/` przed oceną rozwiązań frameworka).
9. **Integracje zewnętrzne** – zaufanie do danych z zewnątrz, błędy i timeouty, ujawnianie szczegółów błędów.
10. **Zgodność i regulacje** – wymagania bankowe/KNF/DORA/RODO wynikające z intentu lub docs/ (wskaż tylko to, co wynika z dokumentów; resztę jako pytanie otwarte).
11. **Wymagania niefunkcjonalne** – czy spec i plan zawierają testowalne wymagania bezpieczeństwa i kryteria akceptacji.

## Przebieg
1. Wczytaj intent/spec/plan i źródła równolegle. Zbuduj mapę: aktorzy, dane, granice zaufania (kto/co wchodzi do systemu), punkty wejścia (UI, API), przepływy pieniędzy/danych.
2. Zidentyfikuj zagrożenia (podejście STRIDE: podszycie, modyfikacja, wyparcie się, ujawnienie, odmowa usługi, podniesienie uprawnień) dla każdego przepływu.
3. Zweryfikuj w istniejącym kodzie, jak dziś zrealizowane są kontrole dotykane zmianą; wskaż rozbieżności docs vs kod.
4. Oceń każde ustalenie: **Dotkliwość** (krytyczna/wysoka/średnia/niska/informacyjna) × **Prawdopodobieństwo** (wysokie/średnie/niskie). Podaj uzasadnienie.
5. Przed zapisem raportu zapytaj o zgodę (wymóg repozytorium): ścieżka `intent/NNN-slug/security-audit.md` i powód. Jeśli użytkownik nie chce pliku, wypisz raport w odpowiedzi.
6. Podsumuj w odpowiedzi: liczba ustaleń wg dotkliwości, 3 najważniejsze ryzyka, czy zmiana jest gotowa do implementacji z perspektywy bezpieczeństwa, następny krok (poprawka intent/spec/plan -> ponowny audyt).

## Wersjonowanie
- Plik: `intent/NNN-slug/security-audit.md`. Nagłówek: `Wersja` (`0.1` szkic) i `Status` (`draft` | `in review` | `accepted`). Nowy raport zawsze `0.1` / `draft`; nie ustawiaj `accepted` samodzielnie.
- Aktualizacja: edytuj plik, podbij wersję, dopisz wpis w „Historia zmian”, wskaż wersje intentu/spec/plan, które audytowano.

## Szablon security-audit.md

```markdown
# Audyt bezpieczeństwa: <tytuł zmiany>
Autor: <rola>. Wersja: 0.1. Status: draft. Data: <RRRR-MM-DD>.
Id: NNN-slug. Audytowane: intent (wersja X), spec (wersja Y), plan (wersja Z).

## 1. Streszczenie zarządcze
<Ocena ogólna, liczba ustaleń wg dotkliwości, 3 najważniejsze ryzyka, rekomendacja: gotowe / gotowe po poprawkach / niegotowe.>

## 2. Zakres i metoda
- Audytowane dokumenty i obszary kodu.
- Poza zakresem / ograniczenia audytu.

## 3. Aktorzy, dane i granice zaufania
| Element | Opis | Wrażliwość |

## 4. Ustalenia
| Id | Obszar | Opis ryzyka i skutek biznesowy | Dotkliwość | Prawdopodobieństwo | Dowód (plik / fragment dokumentu) | Rekomendowane wymaganie / działanie |
<Id w formacie SEC-1, SEC-2...>

## 5. Luki w wymaganiach bezpieczeństwa
<Czego brakuje w intencie/spec/plan: reguły, kryteria akceptacji, testy bezpieczeństwa.>

## 6. Rozbieżności docs vs kod (istotne dla bezpieczeństwa)

## 7. Proponowane dodatki do spec/plan
| Typ (NFR / BR / AC / etap planu) | Propozycja |

## 8. Założenia
- ZAŁOŻENIE: ...

## 9. Pytania otwarte
- [ ] <pytanie> (właściciel odpowiedzi: biznes / analityk / architekt / bezpieczeństwo)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
```
