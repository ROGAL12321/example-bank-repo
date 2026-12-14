# Otwarte pytania, luki i ryzyka

## Cel
Zestawienie niejasności i braków zauważonych w analizie, do decyzji biznesowej/systemowej.

## Luki funkcjonalne
| # | Obserwacja | Pytanie / rekomendacja |
|---|---|---|
| 1 | Brak limitu prób logowania i blokady konta. | Jaka polityka (liczba prób, czas blokady, CAPTCHA)? |
| 2 | Sesja stała 8 h, bez wylogowania po bezczynności; UI nie reaguje automatycznie na wygaśnięcie (dopiero 401 przy akcji). | Czy wymagany timeout bezczynności i automatyczne przekierowanie? |
| 3 | Brak flagi `Secure` na ciasteczku. | Wymagane przed wdrożeniem poza localhost (HTTPS). |
| 4 | Brak limitów kwotowych (dziennych/jednorazowych) – limity: 9 999 999,99 zł na przelew, saldo oraz maksymalne saldo konta inwestycyjnego 9 999 999,99 zł. | Czy wymagane limity? |
| 5 | Brak dodatkowego uwierzytelnienia (SCA) przy przelewie. | Czy dla przelewów własnych wymagane? |
| 6 | Brak numeru/potwierdzenia operacji dla klienta, brak godziny w historii, brak salda po operacji. | Czy potrzebne potwierdzenie PDF/identyfikator? |
| 7 | Historia ograniczona do 25 pozycji, bez paginacji, filtrów i wyszukiwania. | Wymagana pełna historia? |
| 8 | Dane na ekranie nie odświeżają się same (inne sesje/karty). | Czy wymagane odświeżanie lub komunikat o nieaktualnych danych? |
| 9 | ~~UI zakłada dokładnie 2 rachunki~~ – rozwiązane dla 3 rachunków (zmiana 001): etykiety i pasek wg rodzaju rachunku. Pozostaje: okno przelewu wymaga ≥2 rachunków. | Jak ma działać dla klienta z 1 rachunkiem? |
| 10 | Brak rejestracji, resetu hasła, zmiany hasła, wielu klientów w UI. | Poza zakresem demo? |
| 11 | Tytuł przelewu: brak ograniczeń znaków poza długością. | Czy wymagana lista dozwolonych znaków? |
| 12 | Dane historyczne demo nie sumują się do sald początkowych. | Czy ma to znaczenie dla szkoleń/testów? |
| 13 | Komunikaty UI i API różnią się dla kwoty 0 („Podaj kwotę większą od zera.” vs „Kwota musi być większa od zera.”). | Ujednolicić teksty? |
| 14 | Odsetki konta inwestycyjnego są naliczane „leniwie” (logowanie, pulpit, przelew), nie w tle: bez aktywności klienta nie powstają, po przerwie są nadrabiane (maks. 366 dób na żądanie, reszta przy kolejnym). Założenie A14, zmiana 001. | Czy akceptowalne, czy wymagane naliczanie w tle (harmonogram)? |
| 15 | Odsetki ponad maksymalne saldo są dopisywane do limitu (rekomendacja architekta, OQ-6 w specyfikacji 001 – nadal otwarte). | Pominąć całość czy dopisać do limitu? Jaki komunikat po osiągnięciu limitu? |
| 16 | Odsetki nie mają rachunku źródłowego („Bank”) – to nowe środki w systemie, bez uzgodnienia z rachunkiem banku; audyt ogranicza się do konta, doby, kwoty, salda przed/po i czasu księgowania (OQ-3, SEC-4). | Czy wymagany rozszerzony audyt i uzgadnianie? |
| 17 | 4 ostatnie cyfry nowego konta inwestycyjnego są losowe – możliwy duplikat z innym rachunkiem klienta (OQ-7). | Jak nadawać numer i czy wymagana unikalność? |
| 18 | Brak podatku od odsetek; stawka 5% jest stałą w kodzie (nie parametrem biznesowym w bazie). | Czy wymagany podatek i konfigurowalna stawka? |
| 19 | Baza w starym schemacie (bez rodzaju rachunku) jest odrzucana – wymagane uruchomienie na nowej bazie, dotychczasowe dane demo przepadają (OQ-1, A15). | Czy akceptowalne dla środowisk poza demo (wymaga migracji)? |

## Luki w asystencie
| # | Obserwacja |
|---|---|
| 1 | Rozpoznawanie po fragmentach słów – możliwe fałszywe dopasowania (np. „ostatnie saldo” → ostatni przelew). |
| 2 | ~~Filtr po stałych ID~~ – filtr po rodzaju rachunku (zmiana 001). |
| 3 | Brak historii rozmowy po przeładowaniu; brak obsługi kilku intencji w jednej wiadomości. |

## Ryzyka techniczne
| # | Ryzyko |
|---|---|
| 1 | Brak rate limitingu na wszystkich endpointach. |
| 2 | Brak własnego limitu rozmiaru ciała żądania. |
| 3 | Błąd 500 przy przekroczeniu 5 s oczekiwania na blokadę bazy (bez komunikatu specyficznego). |
| 4 | Brak migracji schematu bazy. |
| 5 | Możliwe fałszywe 403 za proxy modyfikującym nagłówek `Host`. |
| 6 | Wspólne, publiczne hasło demo i brak mechanizmów produkcyjnych – tylko do lokalnej demonstracji. |

## Pokrycie testami
Nowe (zmiana 001): `test/investment.test.js` (konto inwestycyjne: otwarcie, odsetki dzienne i zaległe, idempotencja, zmiana czasu, rok przestępny, limit salda, wpłaty/wypłaty, historia, asystent, pomocnicze funkcje UI, stary schemat bazy; scenariusze TC-001…TC-067) i `test/api.test.js` (endpoint `/api/accounts`: kontrole sesji, Origin, Content-Type, limit, komunikaty błędów; uruchamia lokalny serwer Next). Kontrole Origin/Content-Type są więc pokryte automatycznie dla `/api/accounts`.

### `test/bank.test.js`
Pokryte: precyzja i walidacja kwot, logowanie/wylogowanie, przelew (salda, suma, historia), odrzucone przelewy bez zmian, trwałość zapisu i odczyt przez asystenta. Niepokryte automatycznie (wg przeglądu nazw testów): kontrola Origin/Content-Type, limity tytułu, zachowanie UI, współbieżność, wygasanie sesji.
