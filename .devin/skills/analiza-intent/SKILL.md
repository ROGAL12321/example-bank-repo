---
name: analiza-intent
description: Analizuje dokumentację systemową (docs/), codebase i standardy architektoniczne w kontekście notatki o planowanej zmianie (podanej przy wywołaniu) i tworzy wersjonowany plik intent.md zgodnie z AI-native SDLC (Anthropic, etap Plan). Użyj, gdy użytkownik chce zapisać zamiar zmiany w systemie jako intent.md.
---

# Analiza zmiany -> intent.md (AI-native SDLC, etap Plan)

`intent.md` to krótki, czytelny dla człowieka i maszyny proto-spec: **czego chcemy, dlaczego i przy jakich ograniczeniach**. Rozpoczyna proces; potem powstają `spec.md` i `plan.md` (poza zakresem tego skilla). Właściciel produktu przegląda i poprawia dokument przed zatwierdzeniem (commit).

## Wejście
- Notatka o zmianie podana przez użytkownika przy wywołaniu skilla. Jeśli jej brak lub jest zbyt ogólna – zapytaj.
- Źródła do wczytania (tylko odczyt):
  1. `docs/` – cała dokumentacja systemowa (zacznij od `docs/README.md`, następnie pliki 01–07; szczególnie `07-otwarte-pytania-i-luki.md`, `05-api-i-bezpieczenstwo.md`, `06-model-danych.md`).
  2. Codebase – `app/`, `lib/`, `test/`, `package.json`; sprawdź realne zachowanie w miejscach dotkniętych zmianą.
  3. Standardy architektoniczne – `AGENTS.md`, `README.md` oraz faktyczna struktura kodu jako de facto standardy (np. podział `app/api` vs `lib`, konwencje testów). Jeśli użytkownik poda dodatkowe standardy – uwzględnij je. Przed użyciem Next.js zajrzyj do `node_modules/next/dist/docs/` (wymóg AGENTS.md).
  4. Istniejące intenty w `intent/` – by nadać numer i wykryć powiązania/konflikty.

## Styl
- Język polski, zrozumiały dla analityka systemowego w banku; terminy techniczne krótko wyjaśniaj.
- Opisuj zachowanie systemu (co i dlaczego), nie implementację. Bez kodu w intent.md.
- Dokument zwięzły (ok. 1–2 strony). Fakty z docs/kodu oddzielaj od założeń; założenia oznacz jako takie.
- Niczego nie wymyślaj – luki i niejasności trafiają do „Pytań otwartych”, a rozbieżności docs vs kod są wskazywane wprost.
- Nie zmieniaj kodu aplikacji ani istniejących dokumentów.

## Przebieg
1. Wczytaj notatkę i źródła (równolegle).
2. Zidentyfikuj: dotknięte funkcje/przepływy/dane/API, reguły biznesowe, które się zmienią lub muszą pozostać, zgodność ze standardami architektonicznymi, ryzyka i wpływ na bezpieczeństwo/dane.
3. Jeśli brakuje informacji niezbędnych do sekcji (problem, użytkownicy, kryterium sukcesu, zakres) – zadaj **wszystkie pytania naraz** (ask_user_question) przed pisaniem. Pozostałe niejasności zapisz w „Pytaniach otwartych”.
4. Ustal numer i slug: kolejny wolny `NNN` (3 cyfry, od `001`) i krótki slug kebab-case.
5. Zapytaj o zgodę (wymóg repozytorium), podając ścieżkę i powód; dopiero po zgodzie utwórz plik.
6. Zapisz `intent/NNN-slug/intent.md`.
7. Podsumuj: co uwzględniono, rozbieżności docs vs kod, pytania otwarte, kolejny krok (przegląd przez właściciela produktu i commit).

## Wersjonowanie
- Jeden katalog na zmianę: `intent/NNN-slug/intent.md`. Numer jest stały; historia rewizji = git (autor, data, diff).
- W nagłówku pole `Wersja` (uproszczone: `0.1` szkic, `1.0` zatwierdzony, kolejne zmiany `1.1`, `2.0` przy zmianie zakresu) oraz `Status`: `draft` | `in review` | `accepted` | `rejected` | `superseded`.
- Aktualizacja istniejącego intentu: nie twórz nowego numeru – edytuj plik, podbij `Wersja`, dopisz wpis w „Historia zmian”. Nowy numer tylko dla nowej zmiany; zastąpiony intent oznacz `superseded by NNN`.
- Nie ustawiaj statusu `accepted` samodzielnie – robi to właściciel produktu.
- Nie wykonuj `git commit` bez wyraźnej prośby.

## Szablon intent.md

```markdown
# Intent: <krótki tytuł zmiany>
Autor: <imię i nazwisko / rola>. Wersja: 0.1. Status: draft. Data: <RRRR-MM-DD>.
Id: NNN-slug. Powiązane: <inne intenty / sekcje docs/, jeśli są>.

## Problem
<Czego dziś nie da się zrobić, kogo to dotyczy, jaki jest skutek biznesowy.>

## Oczekiwany rezultat
<Jak wygląda stan docelowy z perspektywy użytkownika i biznesu; kryteria sukcesu (mierzalne, jeśli się da).>

## Zakres
- W zakresie: ...
- Poza zakresem: ...

## Dotknięci użytkownicy i systemy
<Role, ekrany/przepływy, API, dane; wskazanie odpowiednich plików docs/ i modułów kodu.>

## Stan obecny (fakty z dokumentacji i kodu)
<Reguły biznesowe i zachowania, które dziś obowiązują i są istotne dla zmiany. Rozbieżności docs vs kod.>

## Ograniczenia
<Bezpieczeństwo, dane osobowe, zgodność, wymagania niefunkcjonalne, standardy architektoniczne (AGENTS.md/README), kompatybilność wsteczna.>

## Założenia i ryzyka
<Założenia (oznaczone jako takie) oraz ryzyka z krótkim opisem wpływu.>

## Pytania otwarte
- [ ] <pytanie> (właściciel odpowiedzi: ...)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
|--------|------|-------|--------|
| 0.1 | <data> | <autor> | Pierwszy szkic |
```
