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
| `accounts` | id, user_id, name, last_digits, position, balance_cents | `balance_cents ≥ 0`; FK → users |
| `transfers` | id, user_id, source_id, destination_id, amount_cents, title, created_at (ISO), request_id | `amount_cents > 0`; `source_id <> destination_id`; UNIQUE (user_id, request_id); FK → accounts/users |

## Dane początkowe (tworzone, gdy brak użytkownika `user-demo`)
- Użytkownik: Anna, `demo@brzeg.local`, hasło `BrzegDemo2026!`.
- Rachunki: **Konto osobiste** (…4028) – 4 830,50 zł; **Konto oszczędnościowe** (…7931) – 12 500,00 zł.
- Przelewy początkowe: 350,00 zł osobiste → oszczędnościowe („Oszczędności na grudzień”, 1 dzień temu); 120,00 zł oszczędnościowe → osobiste („Środki na wydatki”, 3 dni); 500,00 zł osobiste → oszczędnościowe („Miesięczne oszczędności”, 8 dni).

## Reguły
| ID | Reguła |
|---|---|
| RB-D1 | Kwoty wyłącznie jako liczby całkowite groszy. |
| RB-D2 | Saldo nie może być ujemne (gwarantowane także przez bazę). |
| RB-D3 | Przelew nie może mieć tego samego źródła i celu ani kwoty ≤ 0 (gwarantowane przez bazę). |
| RB-D4 | `requestId` jest unikalny w obrębie klienta. |
| RB-D5 | Przelewy nie są usuwane ani edytowane (brak takich operacji w systemie). |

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
| 10 | Brak migracji schematu | Zmiana struktury istniejącej bazy nie jest obsługiwana (`CREATE TABLE IF NOT EXISTS`). |
