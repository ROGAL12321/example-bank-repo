---
name: formatowanie-analizy
description: Formatuje istniejącą analizę systemową/biznesową do postaci gotowej do akceptacji przez przełożonego (streszczenie zarządcze, cel i zakres, reguły biznesowe). Użyj, gdy użytkownik chce przygotować analizę dla szefa.
---

# Formatowanie analizy do akceptacji

Przekształca istniejący plik analizy w zwięzły dokument Markdown dla przełożonego.

## Wejście
- Użytkownik wskazuje plik z analizą. Jeśli nie podał ścieżki, zapytaj o nią.
- Przeczytaj plik w całości. Nie modyfikuj oryginału.

## Styl
- Język polski, zwięzły, biznesowy; bez żargonu technicznego (jeśli niezbędny – krótko wyjaśnij).
- Nacisk na wnioski i decyzje, nie na szczegóły implementacji.
- Krótkie zdania, listy punktowane, tabele tam, gdzie poprawiają czytelność.
- Niczego nie dopisuj od siebie – opieraj się wyłącznie na treści analizy.

## Struktura dokumentu (dokładnie w tej kolejności)

1. **Tytuł** (`# ...`) – nazwa analizy.
2. **Streszczenie zarządcze** – maks. 5–7 zdań/punktów: co analizujemy, kluczowe wnioski, decyzja lub akceptacja, o którą prosimy.
3. **Cel i zakres** – cel analizy; w zakresie / poza zakresem (dwie krótkie listy).
4. **Reguły biznesowe** – tabela:

   | ID | Reguła | Uzasadnienie / źródło |
   |----|--------|-----------------------|
   | RB-01 | ... | ... |

   Numeruj kolejno (RB-01, RB-02, ...). Każda reguła – jedno jasne zdanie.

Bez metryczki, historii zmian i tabeli akceptacji.

## Brakujące informacje
- Jeśli w analizie brakuje danych do którejś sekcji (np. cel, zakres, reguły), **zapytaj użytkownika** (ask_user_question lub zwykłe pytanie) zamiast zgadywać lub wstawiać puste miejsca.
- Zadaj wszystkie pytania naraz, zanim zaczniesz pisać dokument.

## Wyjście
- Zapisz wynik w `ai_agent/output/<nazwa-analizy>-do-akceptacji.md` (utwórz folder, jeśli nie istnieje).
- Przed utworzeniem pliku zapytaj użytkownika o zgodę (wymóg repozytorium) i podaj ścieżkę.
- Po zapisie podaj krótkie podsumowanie: co uwzględniono i o co dopytano.
