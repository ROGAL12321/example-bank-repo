# Model danych

## Cel
Opis danych przechowywanych w SQLite i zasad ich integralności.

## Zakres
Baza `data/bank.sqlite` (lub ścieżka z `BRZEG_DB_PATH`; `:memory:` do testów). Tabele tworzone automatycznie przy pierwszym użyciu. Tryb WAL, timeout blokady 5 s.

## Tabele
| Tabela | Kolumny | Ograniczenia |
|---|---|---|
| `users` | id, email, name, salt, password_hash | `email` UNIQUE |
| `sessions` | token_hash (PK), user_id, expires_at (ms) | FK → users |
| `accounts` | id, user_id, name, last_digits, position, balance_cents, kind, interest_through | `balance_cents ≥ 0`; `kind` ∈ {daily, savings, investment}; unikalny indeks: jedno konto `investment` na klienta; `interest_through` = ostatnia doba (YYYY-MM-DD, Europe/Warsaw), za którą naliczono odsetki; FK → users |
| `interest_postings` | id, user_id, account_id, day, amount_cents, balance_before, balance_after, posted_at (ISO) | `amount_cents > 0`; UNIQUE (account_id, day) – idempotencja naliczania; FK → accounts/users |
| `transfers` | id, user_id, source_id, destination_id, amount_cents, title, created_at (ISO), request_id | `amount_cents > 0`; `source_id <> destination_id`; UNIQUE (user_id, request_id); FK → accounts/users |

## Dane początkowe (tworzone, gdy brak użytkownika `user-demo`)
- Użytkownik: Anna, `demo@brzeg.local`, hasło `BrzegDemo2026!`.
- Rachunki: **Konto osobiste** (…4028) – 4 830,50 zł; **Konto oszczędnościowe** (…7931) – 12 500,00 zł.
- Konto inwestycyjne **nie** jest tworzone z danych początkowych – powstaje dopiero na żądanie klienta (`POST /api/accounts`): nazwa „Konto inwestycyjne”, saldo 0,00 zł, 4 ostatnie cyfry losowe (1000–9999), pozycja = kolejna po istniejących, `interest_through` = doba otwarcia (pierwsze odsetki najwcześniej za następną dobę).
- Przelewy początkowe: 350,00 zł osobiste → oszczędnościowe („Oszczędności na grudzień”, 1 dzień temu); 120,00 zł oszczędnościowe → osobiste („Środki na wydatki”, 3 dni); 500,00 zł osobiste → oszczędnościowe („Miesięczne oszczędności”, 8 dni).

## Reguły
| ID | Reguła |
|---|---|
| RB-D1 | Kwoty wyłącznie jako liczby całkowite groszy. |
| RB-D2 | Saldo nie może być ujemne (gwarantowane także przez bazę). |
| RB-D3 | Przelew nie może mieć tego samego źródła i celu ani kwoty ≤ 0 (gwarantowane przez bazę). Wpis odsetek (`interest_postings`) ma kwotę > 0 i tylko konto docelowe. |
| RB-D4 | `requestId` jest unikalny w obrębie klienta. |
| RB-D5 | Przelewy nie są usuwane ani edytowane (brak takich operacji w systemie). |
| RB-D6 | Saldo konta inwestycyjnego ≤ 9 999 999,99 zł (egzekwowane w logice przelewu i naliczania). |
| RB-D7 | Odsetki za dobę D = saldo na koniec D−1 × 5%/365, zaokrąglone do grosza (połówki w górę), kapitalizacja dzienna; liczone „leniwie” przy logowaniu, odczycie rachunków i przelewie (do 366 dób na żądanie), zawsze przed zmianą salda, w jednej transakcji. Odsetki ponad limit są dopisywane do limitu. |

## Przypadki brzegowe
| # | Sytuacja | Zachowanie |
|---|---|---|
| 1 | Pierwsze uruchomienie | Baza i katalog `data` tworzone automatycznie, dane demo wstawiane w transakcji. |
| 2 | Restart aplikacji | Dane trwałe (testowane: zapis po ponownym otwarciu bazy). |
| 3 | Skasowanie użytkownika demo z bazy | Przy następnym starcie zostanie odtworzony razem z rachunkami i przelewami (wstawienie warunkowane brakiem `user-demo`). |
| 4 | Edycja salda ręcznie w bazie | Sumy nie muszą zgadzać się z historią – saldo nie jest wyliczane z przelewów. |
| 5 | Przerwanie w trakcie zapisu | Transakcje + WAL chronią przed częściowym zapisem. |
| 6 | Dwie instancje aplikacji na jednym pliku | Obsługiwane przez blokady SQLite (timeout 5 s); nie jest to scenariusz wspierany produkcyjnie. |
| 7 | Przechowywanie czasu | Przelewy: ISO UTC; sesje: milisekundy epoki. |
| 8 | Dane osobowe | Jedynie e-mail i imię; hasło tylko jako hash z solą. |
| 9 | Sesje wygasłe | Czyszczone dopiero przy kolejnym udanym logowaniu (mogą zalegać w bazie, ale nie dają dostępu). |
| 10 | Brak migracji schematu | Zmiana struktury istniejącej bazy nie jest obsługiwana (`CREATE TABLE IF NOT EXISTS`). Baza ze starego schematu (bez kolumny `kind`) jest odrzucana komunikatem z poleceniem uruchomienia na nowej bazie (dane demo są odtwarzalne). |
| 11 | Zegar | Czas pochodzi wyłącznie z serwera (wstrzykiwany `clock` w `openBank` – tylko w testach); doba = dzień kalendarzowy Europe/Warsaw; cofnięcie zegara nie powoduje ponownego naliczenia. |
