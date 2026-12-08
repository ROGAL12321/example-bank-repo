---
name: spec-plan
description: Na podstawie istniejącego intent.md (intent/NNN-slug/) tworzy specyfikację zmiany (spec.md) i plan implementacji (plan.md) w ujęciu analitycznym/systemowym, do przekazania architektowi/developerowi w celu oceny wykonalności. Użyj, gdy użytkownik chce przejść od intentu do specyfikacji i planu.
---

# Intent -> spec.md + plan.md (AI-native SDLC, etap Plan)

Skill rozwija zatwierdzony (lub przeglądany) `intent.md` w dwa dokumenty:
- `spec.md` – **co** system ma robić i **dlaczego** (zachowanie, reguły, dane, wyjątki, kryteria akceptacji),
- `plan.md` – **w jakiej kolejności i etapami** wdrożyć zmianę (fazy, zależności, ryzyka, pytania do architekta).

Odbiorca: architekt/developer, który oceni wykonalność. Autor (analityk systemowy) musi móc zweryfikować poprawność treści – dlatego dokumenty są analityczne, nie techniczne.

## Wejście
- Wskazanie intentu (numer lub slug, np. `001`). Jeśli brak – wylistuj `intent/` i zapytaj.
- Źródła (tylko odczyt): `intent/NNN-slug/intent.md`, `docs/` (zwłaszcza `05-api-i-bezpieczenstwo.md`, `06-model-danych.md`, `07-otwarte-pytania-i-luki.md`), `app/`, `lib/`, `test/`, `AGENTS.md`, `README.md`, inne intenty (powiązania/konflikty).
- Jeśli intent ma status `rejected`/`superseded` – ostrzeż i zapytaj, czy kontynuować.

## Styl (ważne)
- Język polski, dla analityka systemowego w banku; terminy techniczne krótko wyjaśniaj.
- Opisuj zachowanie systemu i reguły biznesowe. **Bez kodu, bez nazw klas/funkcji/bibliotek jako rozwiązania, bez projektowania schematu bazy i sygnatur API.** Odwołania do istniejących plików/modułów dozwolone wyłącznie jako wskazanie „gdzie dziś jest ta logika” (stan obecny), nie jako nakaz implementacji.
- Decyzje techniczne (technologia, struktura, wzorce) zostaw architektowi: zapisz je jako **pytania do architekta**, ewentualnie jako opcje z zaletami/wadami na poziomie koncepcyjnym.
- Rozdzielaj **fakty** (docs/kod) od **założeń**; założenia oznaczaj „ZAŁOŻENIE”. Niczego nie wymyślaj – luki trafiają do „Pytań otwartych”. Rozbieżności docs vs kod wskazuj wprost.
- Zwięźle, tabele i listy zamiast prozy. Każdy wymóg ma identyfikator (np. `FR-1`, `BR-1`, `NFR-1`, `AC-1`) i jest weryfikowalny.
- Zachowaj ślad: przy wymogach wskazuj, z którego fragmentu intentu wynikają (np. „← Intent: Zakres”).

## Przebieg
1. Wczytaj intent i źródła (równolegle). Sprawdź, czy intent nie ma nierozwiązanych krytycznych pytań otwartych.
2. Zidentyfikuj: aktorów, przepływy (główne i alternatywne), reguły biznesowe, dane (pojęcia i atrybuty biznesowe), integracje, uprawnienia, wymagania niefunkcjonalne, wpływ na istniejące funkcje i dokumentację.
3. Jeśli brakuje informacji blokujących (np. reguły, progi, role) – zadaj **wszystkie pytania naraz** (ask_user_question) przed pisaniem. Reszta do „Pytań otwartych”.
4. Zapytaj o zgodę (wymóg repozytorium): podaj ścieżki `intent/NNN-slug/spec.md` i `plan.md` oraz powód. Dopiero po zgodzie zapisz pliki. Jeśli pliki istnieją – aktualizuj (patrz Wersjonowanie).
5. Zapisz oba dokumenty w katalogu intentu.
6. Podsumuj: co objęto, rozbieżności docs vs kod, kluczowe założenia, pytania do architekta, kolejny krok (weryfikacja przez analityka -> przekazanie architektowi).

## Wersjonowanie
- Pliki: `intent/NNN-slug/spec.md` i `intent/NNN-slug/plan.md` (ten sam numer co intent).
- Nagłówek: `Wersja` (`0.1` szkic, `1.0` zatwierdzony, `1.1` zmiany, `2.0` zmiana zakresu) i `Status` (`draft` | `in review` | `accepted` | `rejected` | `superseded`). Nowe dokumenty zawsze `0.1` / `draft`. Nie ustawiaj `accepted` samodzielnie.
- Aktualizacja: edytuj plik, podbij wersję, dopisz wpis w „Historia zmian”. Jeśli zmiana wymaga poprawki intentu – wskaż to, nie zmieniaj intentu bez zgody.
- Nie zmieniaj kodu aplikacji ani `docs/`. Nie wykonuj `git commit` bez prośby.

## Szablon spec.md

```markdown
# Specyfikacja: <tytuł zmiany>
Autor: <rola>. Wersja: 0.1. Status: draft. Data: <RRRR-MM-DD>.
Id: NNN-slug. Intent: intent/NNN-slug/intent.md (wersja X). Plan: plan.md.

## 1. Cel i kontekst
<Streszczenie intentu: problem, rezultat, kryterium sukcesu.>

## 2. Zakres
- W zakresie: ...
- Poza zakresem: ...

## 3. Aktorzy i uprawnienia
| Aktor | Rola w zmianie | Uprawnienia / ograniczenia |

## 4. Stan obecny (fakty)
<Istotne dziś zachowania i reguły z docs/ i kodu; rozbieżności docs vs kod.>

## 5. Opis docelowego zachowania
### 5.1 Przepływ główny
<Kroki: aktor -> system -> wynik.>
### 5.2 Przepływy alternatywne i wyjątki
| Id | Sytuacja | Oczekiwane zachowanie systemu | Komunikat dla użytkownika (opisowo) |

## 6. Wymagania funkcjonalne
| Id | Wymaganie | Priorytet (must/should/could) | Źródło w intencie |

## 7. Reguły biznesowe
| Id | Reguła | Wyjątki / uwagi |

## 8. Dane (poziom biznesowy)
<Pojęcia, atrybuty, ich znaczenie, obowiązkowość, walidacje, retencja/wrażliwość (dane osobowe). Bez schematu bazy.>

## 9. Integracje i wpływ na istniejące funkcje
<Dotknięte przepływy, API, ekrany, raporty, dokumentacja; kompatybilność wsteczna.>

## 10. Wymagania niefunkcjonalne
| Id | Obszar (bezpieczeństwo, audyt, wydajność, dostępność, zgodność) | Wymaganie |

## 11. Kryteria akceptacji
| Id | Scenariusz (Dane/Gdy/Wtedy) | Powiązane wymagania |

## 12. Założenia
- ZAŁOŻENIE: ...

## 13. Pytania otwarte
- [ ] <pytanie> (właściciel odpowiedzi: biznes / analityk / architekt)

## Historia zmian
| Wersja | Data | Autor | Zmiana |
```

## Szablon plan.md

```markdown
# Plan implementacji: <tytuł zmiany>
Autor: <rola>. Wersja: 0.1. Status: draft. Data: <RRRR-MM-DD>.
Id: NNN-slug. Specyfikacja: spec.md (wersja X).

## 1. Podejście (poziom koncepcyjny)
<Jak podzielić zmianę na etapy i dlaczego; co dostarcza wartość najwcześniej.>

## 2. Etapy
| Etap | Cel | Zakres (wymagania ze spec) | Zależności | Rezultat weryfikowalny |
<Każdy etap możliwy do wdrożenia i sprawdzenia osobno.>

## 3. Wpływ na istniejący system
<Które obszary (funkcje, przepływy, dane, dokumentacja, testy) zostaną dotknięte; migracja danych/kompatybilność – opisowo.>

## 4. Strategia weryfikacji
<Jak sprawdzić etapy względem kryteriów akceptacji (AC-x); obszary testów; dane testowe – opisowo.>

## 5. Ryzyka i działania ograniczające
| Id | Ryzyko | Wpływ | Prawdopodobieństwo | Działanie |

## 6. Pytania do architekta/developera
<Konkretne pytania o wykonalność i decyzje techniczne, np. wybór podejścia, ograniczenia platformy, szacunek pracochłonności, zgodność ze standardami z AGENTS.md. Każde z odniesieniem do wymagań spec.>
- [ ] ...

## 7. Wymagane decyzje i zależności zewnętrzne
<Decyzje biznesowe, zgody, zespoły zewnętrzne.>

## 8. Kryteria gotowości do wdrożenia (Definition of Done – poziom biznesowy)
- ...

## Historia zmian
| Wersja | Data | Autor | Zmiana |
```
