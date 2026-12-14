---
name: aktualizacja-docs
description: Aktualizuje dokumentację systemową w docs/ po zmianie w kodzie wykonanej w AI-native SDLC. Na podstawie intent/NNN-slug/ (intent, spec, plan, test-scenarios) i faktycznego diffu kodu ustala, co zmieniło się w zachowaniu systemu, wskazuje dotknięte dokumenty docs/ i wprowadza zmiany w istniejącym stylu (po zgodzie użytkownika). Użyj, gdy zmiana została zaimplementowana lub zmergowana i dokumentacja ma odzwierciedlać nowy stan systemu.
argument-hint: "[numer lub slug intentu, np. 001] [opcjonalnie: zakres zmian, np. branch, commit, ścieżki]"
---

# Aktualizacja dokumentacji docs/ po zmianie w kodzie

Skill synchronizuje `docs/` ze **stanem faktycznym systemu** po zmianie wykonanej w AI-native SDLC (intent → spec → plan → implementacja). `docs/` opisuje to, co system **robi** (wyciągnięte z kodu), a nie to, co zaplanowano – dlatego kod jest źródłem prawdy, a dokumenty z `intent/NNN-slug/` służą jako kontekst i wskazówka, gdzie szukać zmian.

## Wejście
- Numer lub slug intentu (np. `001`). Jeśli brak – wylistuj `intent/` i zapytaj.
- Zakres zmiany: domyślnie `git status`, `git diff` oraz commity dotyczące tej zmiany (`git log`); użytkownik może wskazać commit/branch/ścieżki.
- Źródła (tylko odczyt): `intent/NNN-slug/` (`intent.md`, `spec.md`, `plan.md`, `test-scenarios.md`, `security-audit.md` jeśli są), `app/`, `lib/`, `test/`, `docs/`, `AGENTS.md`, `.devin/role-context.md`.
- Jeśli intent ma status `rejected`/`superseded` albo zmiana nie jest zaimplementowana w kodzie – ostrzeż i zapytaj, czy kontynuować. Nie dokumentuj jako istniejącego czegoś, czego nie ma w kodzie.

## Styl
- Język polski, dla analityka systemowego i odbiorców biznesowych; terminologię techniczną wyjaśniaj krótko.
- Opisuj zachowanie systemu (co i dlaczego): przepływy, reguły biznesowe, walidacje, komunikaty, wyjątki – nie szczegóły implementacji.
- Dopasuj się do istniejącej struktury i konwencji `docs/` (cel, zakres, opis, reguły biznesowe, wyjątki, otwarte pytania; identyfikatory funkcji `F-NN`; tabele). Najpierw przeczytaj dokument, który edytujesz.
- Niczego nie wymyślaj; każdą zmianę opieraj na kodzie lub dokumentach intentu, niejasności oznacz jako pytania otwarte.

## Przebieg
1. **Zbierz zmiany.** Przeczytaj dokumenty intentu oraz diff/zmienione pliki kodu (równolegle). Z kodu wyciągnij: nowe/zmienione funkcje i endpointy, walidacje i komunikaty, zmiany w modelu danych (tabele, ograniczenia, dane początkowe), zmiany w UI i asystencie, zmiany w bezpieczeństwie.
2. **Zmapuj na dokumenty docs/:**

| Rodzaj zmiany | Dokument |
|---|---|
| Logowanie, wylogowanie, sesja | `01-logowanie-i-sesja.md` |
| Pulpit, rachunki, historia, saldo łączne | `02-pulpit-rachunki-historia.md` |
| Przelewy (formularz, księgowanie, idempotentność) | `03-przelew-wlasny.md` |
| Asystent czatowy | `04-asystent.md` |
| Endpointy, kody błędów, kontrola żądań, bezpieczeństwo | `05-api-i-bezpieczenstwo.md` |
| Tabele, ograniczenia, dane początkowe | `06-model-danych.md` |
| Nowe luki, ryzyka, rozstrzygnięte pytania, pokrycie testami | `07-otwarte-pytania-i-luki.md` |
| Nowa funkcja / endpoint / dokument, data stanu, słownik, poza zakresem | `README.md` (spis, mapa funkcji, słownik) |

   Nowa, odrębna funkcja bez pasującego dokumentu → zaproponuj nowy plik `NN-nazwa.md` (kolejny numer) i dopisz go do `README.md`.
3. **Sprawdź spójność** (odczyt): czy zmiana nie unieważnia innych fragmentów `docs/` (np. liczba rachunków, limity, komunikaty, mapa funkcji, „poza zakresem”). Przeszukaj `docs/` po terminach dotkniętych zmianą. Pozycje w `07` rozwiązane zmianą oznacz przekreśleniem `~~...~~` z adnotacją (zmiana NNN), zgodnie z dotychczasową praktyką; nowe luki dopisz.
4. **Przygotuj plan zmian** (do odpowiedzi, przed zapisem): lista plików docs/, w każdym: sekcja, co dodać / zmienić / usunąć, źródło (plik kodu lub dokument intentu). Wskaż rozbieżności kod ↔ spec (w `docs/` wygrywa kod; rozbieżność zapisz w `07` jako pytanie/lukę).
5. **Zapytaj o zgodę** (wymóg repozytorium) – podaj pliki i jednolinijkowy powód dla każdego. Dopiero po wyraźnej zgodzie edytuj; zgoda dotyczy tylko wymienionych plików.
6. **Zaktualizuj docs/**: wprowadzaj zmiany minimalnie (edycje, nie przepisywanie całych dokumentów); zachowaj numerację, identyfikatory i formatowanie. W `README.md` zaktualizuj datę „stan na” (dzisiejsza data), spis dokumentów i mapę funkcji, jeśli się zmieniły.
7. **Zweryfikuj**: sprawdź, czy linki między dokumentami działają i czy nie ma sprzeczności z kodem i innymi dokumentami (ponowne wyszukiwanie terminów).
8. **Podsumuj**: zmienione pliki i sekcje, nowe/rozstrzygnięte pytania otwarte, rozbieżności kod ↔ spec, kolejny krok (np. przegląd przez analityka, `llm-judge`, `jira-story-sync`).

## Zasady
- Modyfikuj wyłącznie pliki w `docs/`. Nie zmieniaj kodu, `intent/`, `jira-tasks/`; nie wykonuj `git commit`/`push`.
- Nie usuwaj istniejącej treści, której zmiana nie dotyczy; nie zmieniaj stylu dokumentów.
- Opisuj stan aktualny systemu, nie plany; funkcje tylko zaplanowane (brak w kodzie) trafiają co najwyżej do `07` jako informacja o planowanej zmianie.
- Przy wątpliwościach co do reguły biznesowej – nie zgaduj, dopisz pytanie otwarte w `07` i wskaż je w podsumowaniu.
