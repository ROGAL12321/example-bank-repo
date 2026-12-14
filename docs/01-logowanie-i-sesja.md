# F-01 Logowanie, F-02 Wylogowanie, sesja

## Cel
Uwierzytelnienie klienta e-mailem i hasłem oraz utrzymanie sesji do czasu wylogowania lub wygaśnięcia.

## Zakres
Ekran logowania, `POST /api/login`, `POST /api/logout`, ciasteczko sesji, weryfikacja sesji przy każdym żądaniu chronionym i przy wejściu na `/`.

## Opis

### Logowanie
1. Niezalogowany użytkownik wchodzący na `/` widzi ekran logowania (e-mail, hasło, przycisk „Uzupełnij danymi demo”).
2. „Uzupełnij danymi demo” wpisuje `demo@brzeg.local` / `BrzegDemo2026!` i czyści komunikat błędu.
3. Po „Zaloguj się” przeglądarka wysyła `POST /api/login` `{email, password}`.
4. Serwer: normalizuje e-mail (`trim` + małe litery), sprawdza hasło (scrypt, porównanie w stałym czasie), generuje losowy token (32 bajty, base64url), zapisuje w bazie **tylko jego skrót SHA-256**, ustawia ciasteczko.
5. Po utworzeniu sesji serwer nalicza zaległe odsetki konta inwestycyjnego klienta (jeśli je ma i minęła co najmniej jedna doba od ostatniego naliczenia); klient bez konta inwestycyjnego nie jest tym dotknięty.
6. Sukces → `200 {ok:true}`; UI przeładowuje stronę i pokazuje pulpit.

### Ciasteczko
`brzeg_session`; `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age` = 8 h (28 800 s). Brak flagi `Secure`.

### Wylogowanie
`POST /api/logout` usuwa sesję z bazy (jeśli ciasteczko istnieje) i zeruje ciasteczko (`Max-Age=0`). Zawsze zwraca `200 {ok:true}`. UI przeładowuje stronę → ekran logowania.

### Weryfikacja sesji
Token musi mieć format 43 znaków `[A-Za-z0-9_-]`, istnieć w bazie (po skrócie) i nie być wygasły (`expires_at > teraz`).

## Reguły biznesowe
| ID | Reguła |
|---|---|
| RB-L1 | Sesja trwa stałe 8 godzin od zalogowania (bez przedłużania przy aktywności). |
| RB-L2 | Hasła nie są przechowywane jawnie (sól + scrypt); tokeny sesji w bazie tylko jako skrót. |
| RB-L3 | Komunikat błędu logowania jest taki sam dla złego e-maila i złego hasła („Nieprawidłowy e-mail lub hasło.”, 401) – brak ujawniania istnienia konta. |
| RB-L4 | Wygasłe sesje są usuwane z bazy przy każdym udanym logowaniu (jakiegokolwiek użytkownika). |
| RB-L5 | Wylogowanie unieważnia sesję po stronie serwera, nie tylko ciasteczko. |
| RB-L6 | Logowanie jest jednym z momentów „leniwego” naliczania odsetek konta inwestycyjnego (zob. [06-model-danych.md](06-model-danych.md), RB-D7). |

## Przypadki brzegowe
| # | Sytuacja | Zachowanie |
|---|---|---|
| 1 | E-mail z wielkimi literami / spacjami (`  Demo@Brzeg.Local `) | Zalogowanie działa (normalizacja). |
| 2 | Hasło ze spacjami na końcu | Spacje **nie** są obcinane – hasło niepoprawne. |
| 3 | E-mail > 254 lub hasło > 256 znaków | Odrzucone jak błędne dane (401), bez sprawdzania hasła. |
| 4 | Brak pola / pole nie jest tekstem (np. liczba) | 401 „Nieprawidłowy e-mail lub hasło.”. |
| 5 | Nieistniejący e-mail | Hash i tak jest liczony (wyrównanie czasu odpowiedzi) → 401. |
| 6 | Ciało żądania nie jest obiektem JSON (tablica, tekst, puste) | 400 „Niepoprawny format danych.”. |
| 7 | Nagłówek `Content-Type` inny niż `application/json` | 415 „Wyślij dane w formacie JSON.”. |
| 8 | Wielokrotne logowanie | Każde tworzy nową, niezależną sesję; stare pozostają ważne do wygaśnięcia lub wylogowania. |
| 9 | Wygasła/sfałszowana/uszkodzona wartość ciasteczka | Traktowana jak brak sesji: `/` pokazuje logowanie, API → 401 „Zaloguj się ponownie, aby kontynuować.”. |
| 10 | Wygaśnięcie sesji podczas pracy na otwartym pulpicie | UI nie wykrywa tego z góry; następna akcja (przelew, czat) zwraca 401 z komunikatem. UI nie przekierowuje automatycznie na logowanie. |
| 11 | Wylogowanie bez sesji | 200, bez efektu. |
| 12 | Wylogowanie z jednej karty | Pozostałe karty z tą samą sesją tracą dostęp (wspólne ciasteczko); ich UI pokaże błąd przy następnej akcji. |
| 13 | Wielokrotne kliknięcie przycisku | Przyciski są blokowane na czas żądania („Logowanie…”, „Wylogowywanie…”). |
| 14 | Błąd sieci przy logowaniu/wylogowaniu | Komunikat (z serwera lub „Operacja nie powiodła się. Spróbuj ponownie.”), przycisk odblokowany. |
| 15 | Wielokrotne nieudane próby | **Brak** blokady konta i limitu prób (patrz luki). |
| 16 | Skasowanie bazy/katalogu `data` | Wszystkie sesje znikają; dane demo odtwarzane przy starcie. |

## Otwarte pytania
Zob. [07-otwarte-pytania-i-luki.md](07-otwarte-pytania-i-luki.md): brak limitu prób, brak flagi `Secure`, brak automatycznego wylogowania po bezczynności.
