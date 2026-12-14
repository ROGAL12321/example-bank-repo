# API i bezpieczeństwo

## Cel
Opis kontraktu HTTP i mechanizmów ochronnych wspólnych dla wszystkich endpointów.

## Zakres
`POST /api/login`, `/api/logout`, `/api/accounts`, `/api/transfers`, `/api/chat` (wspólny wrapper `action()` w `lib/http.js`) oraz renderowanie strony `/`. Zaimplementowana jest tylko metoda **POST** (inne metody na `/api/*` – domyślna obsługa Next.js, 405).

## Kolejność kontroli żądania
1. **Pochodzenie** – odrzucone (403 „Żądanie pochodzi spoza aplikacji.”) gdy `Sec-Fetch-Site: cross-site`, albo gdy nagłówek `Origin` jest niepoprawny/ma inny host niż `Host`.
2. **Content-Type** `application/json` (dopuszczalny dopisek `; charset=…`) – inaczej 415.
3. **Sesja** (dla endpointów chronionych) – brak/niepoprawna → 401.
4. **Ciało** – musi być obiektem JSON (nie tablicą, nie `null`, nie tekstem) – inaczej 400 „Niepoprawny format danych.”.
5. Logika endpointu.

Uwaga: sesja jest sprawdzana **przed** parsowaniem ciała, więc niezalogowany z błędnym JSON dostaje 401.

## Endpointy
| Endpoint | Ciało | Sukces | Błędy |
|---|---|---|---|
| `POST /api/login` | `{email, password}` | 200 `{ok:true}` + ciasteczko | 401 złe dane |
| `POST /api/logout` | `{}` (dowolny obiekt) | 200 `{ok:true}`, ciasteczko zerowane | – |
| `POST /api/transfers` | `{sourceId, destinationId, amount, title, requestId}` | 200 `{accounts[], transfers[]}` | 400, 401, 404, 409 |
| `POST /api/accounts` | `{}` (pola dodatkowe ignorowane) | 200 `{accounts[], transfers[]}` – otwiera konto inwestycyjne (saldo 0,00 zł) | 401, 403, 415, 400, 409 „Konto inwestycyjne już istnieje.” |
| `POST /api/chat` | `{message}` | 200 `{answer}` | 400, 401 |

Odpowiedź błędu: `{"error": "<komunikat po polsku>"}`.

## Kody błędów
| Kod | Znaczenie |
|---|---|
| 400 | Błędne dane (kwota, tytuł, rachunki, requestId, format ciała, wiadomość) |
| 401 | Brak/wygasła sesja lub złe dane logowania |
| 403 | Żądanie spoza aplikacji (cross-site) |
| 404 | Rachunek nie znaleziony / nie należy do klienta |
| 409 | Brak środków; konflikt `requestId`; konto inwestycyjne już istnieje; przekroczenie maksymalnego salda konta inwestycyjnego |
| 415 | Zły Content-Type |
| 500 | Błąd nieoczekiwany – ogólny komunikat „Wystąpił błąd. Spróbuj ponownie.”, szczegóły tylko w logu serwera |

## Mechanizmy bezpieczeństwa
- Ciasteczko `HttpOnly` + `SameSite=Strict` (ochrona przed kradzieżą przez skrypt i CSRF) oraz dodatkowa kontrola Origin/Sec-Fetch-Site.
- Hasła: scrypt z solą; porównanie w stałym czasie; wyrównanie czasu dla nieistniejącego konta.
- Tokeny sesji: 256 bit losowości, w bazie tylko SHA-256.
- Zapytania SQL parametryzowane (brak sklejania tekstu).
- Autoryzacja obiektowa: każde zapytanie o rachunki zawiera `user_id`.
- Komunikaty błędów nie ujawniają szczegółów technicznych.

## Przypadki brzegowe
| # | Sytuacja | Zachowanie |
|---|---|---|
| 1 | Żądanie bez `Origin` (np. curl) | Dozwolone, jeśli reszta kontroli przejdzie (nagłówek jest opcjonalny). |
| 2 | `Sec-Fetch-Site: same-site` (inna subdomena) | Nie blokowane przez tę regułę; decyduje porównanie `Origin` z `Host`. |
| 3 | `Origin` z innym portem/hostem niż `Host` | 403. |
| 4 | Za reverse proxy zmieniającym `Host` | Może powodować fałszywe 403 (do weryfikacji przy wdrożeniu). |
| 5 | Zbyt duże ciało żądania | Brak własnego limitu w aplikacji (polega na domyślnych ograniczeniach platformy). |
| 6 | Dodatkowe, nieznane pola w JSON | Ignorowane. |
| 7 | Równoległe żądania | Zapisy serializowane transakcją SQLite (timeout 5 s). |
| 8 | Brak limitu liczby żądań (rate limiting) | Nie istnieje – dotyczy logowania, czatu i przelewów. |
| 9 | Brak flagi `Secure` na ciasteczku | Działa przez HTTP (założenie lokalnej demonstracji, serwer na loopback). |
| 10 | Wspólne publiczne hasło demo | Przeznaczone wyłącznie do demonstracji lokalnej. |

## Otwarte pytania
Zob. [07-otwarte-pytania-i-luki.md](07-otwarte-pytania-i-luki.md).
