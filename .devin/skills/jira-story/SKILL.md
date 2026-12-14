---
name: jira-story
description: Przygotowuje zadanie JIRA typu Story (treść w formacie User Story) na podstawie intent.md, spec.md i plan.md z katalogu intent/NNN-slug/, wraz z aktualnym statusem analizy AI-native SDLC (Anthropic) i linkami do wszystkich trzech plików. Wersja przykładowa/treningowa – nie łączy się z JIRA ani żadnym MCP. Użyj, gdy użytkownik chce utworzyć lub zaktualizować Story w JIRA dla zmiany opisanej w intencie.
---

# Intent/spec/plan -> JIRA Story (wersja treningowa)

Skill generuje **gotową do wklejenia treść** zadania JIRA typu Story. Nie wywołuje żadnego API ani serwera MCP. Wynik to plik Markdown `jira-tasks/NNN-slug.md` (folder `jira-tasks/` w korzeniu repozytorium; utwórz, jeśli nie istnieje; po zgodzie użytkownika) oraz jego podsumowanie w odpowiedzi.

Odbiorca: zespół (PO, architekt, developerzy, testerzy). Autor: analityk systemowy – treść ma być zrozumiała biznesowo i weryfikowalna.

## Wejście
- Wskazanie intentu (numer lub slug, np. `001`). Jeśli brak – wylistuj `intent/` i zapytaj.
- Źródła (tylko odczyt): `intent/NNN-slug/intent.md`, `spec.md`, `plan.md`.
- Opcjonalnie od użytkownika: klucz projektu JIRA (np. `BRZ`), epik, priorytet, etykiety, bazowy URL repozytorium. Brak = zostaw placeholder (`<PROJEKT>`, `<EPIK>`), niczego nie zgaduj.
- Jeśli brakuje `spec.md` lub `plan.md` – zaznacz to w statusie analizy (etap „nieukończony”) i kontynuuj tylko na tym, co istnieje.

## Styl
- Język polski, zwięźle, bez kodu i decyzji technicznych (te są w planie / u architekta).
- Fakty z dokumentów, nie własne wymysły. Brak informacji -> „Do ustalenia” i pozycja w sekcji Pytania otwarte.
- Format opisu: Markdown; zapytaj, jeśli instancja JIRA wymaga wiki markup.

## Przebieg
1. Wczytaj intent, spec i plan (równolegle). Odczytaj z nagłówków: `Wersja`, `Status`, `Data`, `Id`.
2. Ustal **status analizy** wg etapów AI-native SDLC (Plan):
   - Intent / Spec / Plan: obecny, wersja, status,
   - Ocena architekta: oczekuje / zakończona (wg plan.md, sekcja „Pytania do architekta” – ile odhaczonych),
   - Liczba otwartych pytań (nieodhaczone `- [ ]` w spec.md §13 i plan.md §6),
   - Etap ogólny: `Intent` -> `Spec + Plan (draft)` -> `W przeglądzie` -> `Zaakceptowana` (wg najniższego statusu dokumentów; nie ustawiaj `accepted` samodzielnie).
3. Zbuduj Story z sekcji poniżej. Kryteria akceptacji przenieś/skondensuj ze `spec.md` §11 z zachowaniem identyfikatorów (AC-x, FR-x).
4. Zbuduj linki do plików (patrz niżej).
5. Zapytaj o zgodę na zapis `jira-tasks/NNN-slug.md` (wymóg repozytorium) i zapisz po zgodzie. Jeśli istnieje – zaktualizuj i dopisz wpis w „Historia zmian”.
6. Podsumuj: tytuł, status analizy, brakujące dane (projekt, epik), kolejny krok (ręczne wklejenie do JIRA).

## Linki do plików
- Jeśli użytkownik poda bazowy URL (np. `https://github.com/<org>/<repo>/blob/<branch>/`), twórz pełne URL-e: `<baza>intent/NNN-slug/intent.md` itd. Bazę można ustalić z `git remote get-url origin` (odczyt) – potwierdź z użytkownikiem.
- Bez URL-a podaj ścieżki względne od korzenia repozytorium i oznacz: „URL do uzupełnienia”.
- Zawsze linkuj **wszystkie trzy**: intent.md, spec.md, plan.md (z wersją i statusem).

## Szablon pliku jira-tasks/NNN-slug.md

```markdown
# JIRA Story: <tytuł>
Wersja: 0.1. Data: <RRRR-MM-DD>. Id analizy: NNN-slug.
(Treść przykładowa/treningowa – do ręcznego wklejenia do JIRA.)

## Pola zgłoszenia
| Pole | Wartość |
|---|---|
| Typ zgłoszenia | Story |
| Projekt | <PROJEKT> |
| Podsumowanie (Summary) | <„<Funkcja> – <rezultat>”> |
| Epik | <EPIK / brak> |
| Priorytet | <z intentu/spec lub „Do ustalenia”> |
| Etykiety | analiza-ai-native, <slug> |
| Story points | Do oszacowania przez zespół |

## Opis (User Story)
**Jako** <aktor, spec §3>
**chcę** <potrzeba / funkcjonalność>
**aby** <wartość biznesowa, z intentu>.

## Kontekst i cel
<2–4 zdania: problem i oczekiwany rezultat, z intentu/spec §1.>

## Zakres
- W zakresie: ...
- Poza zakresem: ...

## Reguły biznesowe
- BR-x: <skrót reguły> (szczegóły: spec.md §7)

## Kryteria akceptacji
- AC-1 (FR-x): Dane <...>, gdy <...>, wtedy <...>

## Zależności i ryzyka
- <z plan.md §2, §5, §7>

## Pytania otwarte
- [ ] <pytanie> (właściciel: biznes / analityk / architekt)

## Definition of Ready
- [ ] Intent zaakceptowany
- [ ] Spec zaakceptowana
- [ ] Plan zweryfikowany przez architekta (wykonalność, szacunek)
- [ ] Brak otwartych pytań blokujących

## Definition of Done (poziom biznesowy)
<z plan.md §8>

## Status analizy (AI-native SDLC – etap Plan)
**Etap ogólny:** <Intent | Spec + Plan (draft) | W przeglądzie | Zaakceptowana>
**Stan na:** <RRRR-MM-DD>

| Artefakt | Wersja | Status | Plik |
|---|---|---|---|
| Intent | <x> | <status> | [intent.md](<link>) |
| Specyfikacja | <x> | <status> | [spec.md](<link>) |
| Plan implementacji | <x> | <status> | [plan.md](<link>) |

- Ocena wykonalności przez architekta: <oczekuje / zakończona>
- Otwarte pytania: <N> (spec: <a>, plan: <b>)
- Kolejny krok: <np. weryfikacja przez analityka -> przekazanie architektowi>

## Załączniki / linki
- Intent: <link>
- Specyfikacja: <link>
- Plan: <link>

## Historia zmian
| Wersja | Data | Autor | Zmiana |
```

## Zasady
- Nie zmieniaj intent/spec/plan ani kodu, nie wykonuj `git commit`/`push`.
- Nie wywołuj narzędzi MCP/JIRA – to wersja treningowa; przypomnij, że treść trzeba wkleić ręcznie.
- Przy aktualizacji statusu analizy odśwież tylko sekcję „Status analizy”, linki i historię zmian.
