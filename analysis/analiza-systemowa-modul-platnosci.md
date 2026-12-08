# Analiza systemowa: moduł płatności (przelewy własne)

> Uwaga: w repozytorium nie ma modułu o nazwie „płatności". Funkcjonalnością płatniczą jest **przelew własny** (między rachunkami tego samego klienta). Analiza dotyczy tego zakresu.

## 1. Cel
Umożliwienie zalogowanemu klientowi przesunięcia środków między jego własnymi rachunkami (Konto osobiste, Konto oszczędnościowe) z potwierdzeniem, bezpiecznym księgowaniem i widoczną historią.

## 2. Zakres
**W zakresie:** formularz przelewu i potwierdzenie, walidacje, księgowanie obu stron, historia (25 ostatnich operacji), ochrona przed duplikatem, powiązanie z chatbotem (tylko informacja).
**Poza zakresem (nie istnieje w systemie):** przelewy zewnętrzne/na inne numery rachunków, płatności kartą, BLIK, zlecenia stałe i terminowe, limity, waluty inne niż PLN, SCA/autoryzacja SMS, anulowanie przelewu.

## 3. Opis rozwiązania

### 3.1 Komponenty
| Warstwa | Element | Rola |
|---|---|---|
| UI | `app/bank-ui.js` – `TransferDialog`, `History` | formularz, ekran potwierdzenia, lista operacji |
| API | `POST /api/transfers` (`app/api/transfers/route.js`) | przyjmuje żądanie, zwraca zaktualizowane salda i historię |
| Wspólna obsługa HTTP | `lib/http.js` – `action()` | kontrola pochodzenia żądania, format JSON, sesja, mapowanie błędów |
| Logika | `lib/bank.js` – `transfer()`, `parseAmount()` | walidacje i księgowanie |
| Dane | SQLite: `accounts`, `transfers` | salda, historia, idempotentność |

### 3.2 Przepływ główny
1. Klient klika **Nowy przelew**.
2. Wybiera rachunek źródłowy i docelowy, wpisuje kwotę i opcjonalny tytuł.
3. **Sprawdź przelew** – walidacja po stronie przeglądarki; system generuje identyfikator żądania (UUID).
4. Ekran podsumowania (z rachunku, na rachunek, tytuł, kwota) – **Potwierdź przelew** lub **Wróć**.
5. Przeglądarka wysyła `POST /api/transfers`.
6. Serwer weryfikuje żądanie i sesję, powtarza walidacje, w jednej transakcji: sprawdza duplikat, sprawdza rachunki i saldo, obciąża źródło, uznaje cel, zapisuje przelew.
7. Odpowiedź zawiera aktualne salda i historię; UI pokazuje „Przelew wykonany. Salda zostały zaktualizowane."

### 3.3 Model danych (przelew)
Identyfikator, użytkownik, rachunek źródłowy, rachunek docelowy, kwota w groszach (>0), tytuł, data utworzenia (ISO), identyfikator żądania. Unikalność: (użytkownik, identyfikator żądania). Salda w groszach, saldo ≥ 0 (ograniczenie bazy).

## 4. Reguły biznesowe
| ID | Reguła |
|---|---|
| RB-01 | Przelew tylko między dwoma **różnymi** rachunkami; kontrola w UI, w logice i w bazie. |
| RB-02 | Oba rachunki muszą należeć do zalogowanego klienta (w przeciwnym razie 404). |
| RB-03 | Kwota: do 7 cyfr całkowitych i max 2 miejsca po przecinku/kropce (separator `,` lub `.`); maks. 9 999 999,99 PLN; kwota > 0. |
| RB-04 | Waluta wyłącznie PLN; kwoty przechowywane jako liczby całkowite groszy (brak błędów zaokrągleń). |
| RB-05 | Kwota nie może przekraczać salda rachunku źródłowego (409); saldo nie może spaść poniżej zera (brak debetu). |
| RB-06 | Tytuł opcjonalny, maks. 100 znaków; po przycięciu spacji pusty tytuł zamieniany na „Przelew własny". |
| RB-07 | Przelew wymaga dodatkowego kroku potwierdzenia w UI. |
| RB-08 | Księgowanie jest atomowe: obciążenie, uznanie i wpis w historii wykonują się razem albo wcale. |
| RB-09 | Idempotentność: ponowienie żądania z tym samym identyfikatorem i tymi samymi danymi nie księguje drugi raz, zwraca aktualny stan; ten sam identyfikator z innymi danymi daje 409. |
| RB-10 | Przelew realizowany natychmiast, bez statusów pośrednich i bez możliwości cofnięcia. |
| RB-11 | Historia pokazuje 25 ostatnich przelewów, od najnowszego. |
| RB-12 | Operacja wymaga aktywnej sesji (ważność 8 godzin), w przeciwnym razie 401. |

## 5. Zabezpieczenia i kontrola żądań
- Odrzucenie żądań cross-site i z innego hosta (403).
- Wymagany format JSON (415) i poprawna struktura danych (400).
- Cookie sesji: HttpOnly, SameSite=Strict.
- Nieznane błędy zwracają ogólny komunikat (500), szczegóły trafiają do logu serwera.

## 6. Wyjątki i komunikaty błędów
| Sytuacja | Kod | Komunikat |
|---|---|---|
| Ten sam rachunek / brak wyboru | 400 | Wybierz dwa różne rachunki. |
| Zły format kwoty | 400 | Podaj kwotę w PLN z maksymalnie dwoma miejscami po przecinku. |
| Kwota 0 | 400 | Kwota musi być większa od zera. |
| Tytuł > 100 znaków | 400 | Tytuł może mieć maksymalnie 100 znaków. |
| Błędny identyfikator żądania | 400 | Odśwież formularz i ponów próbę. |
| Brak sesji | 401 | Zaloguj się ponownie, aby kontynuować. |
| Żądanie spoza aplikacji | 403 | Żądanie pochodzi spoza aplikacji. |
| Rachunek nie istnieje/cudzy | 404 | Nie znaleziono wybranych rachunków. |
| Brak środków | 409 | Brak wystarczających środków na rachunku. |
| Reużyty identyfikator z innymi danymi | 409 | Identyfikator przelewu został już użyty dla innej operacji. |
| Błąd techniczny | 500 | Wystąpił błąd. Spróbuj ponownie. |

## 7. Przypadki brzegowe
- Podwójne kliknięcie „Potwierdź" lub ponowienie po zerwaniu połączenia – obsłużone idempotentnością (RB-09); UI blokuje przyciski w trakcie wysyłania.
- Saldo zmienione w innej sesji między ekranem a potwierdzeniem – serwer sprawdza saldo ponownie.
- Równoległe przelewy – transakcja `BEGIN IMMEDIATE` serializuje zapisy.
- Kwota ze spacją jako separatorem tysięcy (np. „1 000") – odrzucona przez format.
- Kwota „0,00" – odrzucona.

## 8. Weryfikacja (istniejące testy)
Testy `test/bank.test.js` pokrywają: precyzję kwot, poprawny przelew i sumę sald, idempotentność i konflikt, odrzucenia (brak środków, ten sam rachunek, nieistniejący/cudzy rachunek) bez zmiany danych oraz trwałość po ponownym otwarciu bazy. **Brak testów** dla warstwy HTTP (403/415/401) i UI.

## 9. Otwarte pytania / luki do doprecyzowania
1. Czy „moduł płatności" ma obejmować także przelewy zewnętrzne, karty, BLIK, zlecenia stałe? Obecnie ich nie ma.
2. Czy wymagane są limity (dzienne/jednorazowe) i silniejsze uwierzytelnienie (SCA) przy potwierdzeniu?
3. Brak daty/godziny realizacji i statusu operacji – czy potrzebne (np. zaplanowane, odrzucone)?
4. Historia pokazuje tylko 25 pozycji, bez filtrowania, wyszukiwania i paginacji – czy to wystarczające?
5. Historia nie pokazuje salda po operacji ani kierunku (obciążenie/uznanie) względem konkretnego rachunku.
6. Identyfikator żądania (klucz idempotentności) jest generowany przy kroku „Sprawdź"; po „Wróć" i ponownym zatwierdzeniu powstaje nowy – czy to zamierzone?
7. Brak limitu częstotliwości przelewów (ochrona przed nadużyciem) oraz brak osobnego audytu operacji poza tabelą przelewów.
8. Tytuł nie ma ograniczenia zestawu znaków – czy wymagana jest lista dozwolonych znaków jak w standardach przelewów krajowych?
9. UI zakłada co najmniej dwa rachunki (`accounts[1]`) – czy system ma obsługiwać inną liczbę rachunków?
10. Brak potwierdzenia przelewu dla klienta (np. PDF/numer referencyjny).
