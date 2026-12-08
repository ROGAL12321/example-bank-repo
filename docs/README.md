# Dokumentacja systemowa – Brzeg Bank (demo)

## Cel
Opis funkcji systemu, ich zachowania, reguł biznesowych i przypadków brzegowych, wyciągnięty z aktualnego kodu repozytorium (stan na 2026-12-08).

## Zakres
Aplikacja demonstracyjna bankowości osobistej (Next.js + SQLite, interfejs po polsku). Jeden klient demo, dwa rachunki, przelewy własne, prosty asystent czatowy.

## Spis dokumentów
| Plik | Zawartość |
|---|---|
| [01-logowanie-i-sesja.md](01-logowanie-i-sesja.md) | F-01 Logowanie, F-02 Wylogowanie, sesja |
| [02-pulpit-rachunki-historia.md](02-pulpit-rachunki-historia.md) | F-03 Pulpit i saldo łączne, F-04 Rachunki, F-05 Historia operacji |
| [03-przelew-wlasny.md](03-przelew-wlasny.md) | F-06 Przelew własny (formularz, potwierdzenie, księgowanie, idempotentność) |
| [04-asystent.md](04-asystent.md) | F-07 Asystent czatowy |
| [05-api-i-bezpieczenstwo.md](05-api-i-bezpieczenstwo.md) | Kontrakt API, kontrola żądań, kody błędów, bezpieczeństwo |
| [06-model-danych.md](06-model-danych.md) | Tabele, ograniczenia, dane początkowe |
| [07-otwarte-pytania-i-luki.md](07-otwarte-pytania-i-luki.md) | Niejasności, luki i ryzyka do doprecyzowania |

## Mapa funkcji
| ID | Funkcja | Endpoint | Wymaga sesji |
|---|---|---|---|
| F-01 | Logowanie | `POST /api/login` | nie |
| F-02 | Wylogowanie | `POST /api/logout` | nie (działa też bez sesji) |
| F-03/04/05 | Pulpit, rachunki, historia | renderowane po stronie serwera na `/` | tak (inaczej ekran logowania) |
| F-06 | Przelew własny | `POST /api/transfers` | tak |
| F-07 | Asystent | `POST /api/chat` | tak |

## Poza zakresem (nie istnieje w systemie)
Rejestracja, reset hasła, wielu klientów w UI, przelewy zewnętrzne, karty, BLIK, zlecenia stałe, limity, waluty inne niż PLN, SCA/SMS, anulowanie przelewu, eksport historii, paginacja, odświeżanie danych w tle.

## Słownik
- **Grosze (cents)** – kwoty przechowywane jako liczby całkowite (1 PLN = 100).
- **requestId** – identyfikator żądania przelewu (UUID) generowany przez przeglądarkę; chroni przed podwójnym wykonaniem.
- **Idempotentność** – ponowienie tego samego żądania nie zmienia stanu drugi raz.
- **Sesja** – wpis w bazie powiązany z ciasteczkiem `brzeg_session`.
