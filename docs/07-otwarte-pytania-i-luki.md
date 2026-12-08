# Otwarte pytania, luki i ryzyka

## Cel
Zestawienie niejasności i braków zauważonych w analizie, do decyzji biznesowej/systemowej.

## Luki funkcjonalne
| # | Obserwacja | Pytanie / rekomendacja |
|---|---|---|
| 1 | Brak limitu prób logowania i blokady konta. | Jaka polityka (liczba prób, czas blokady, CAPTCHA)? |
| 2 | Sesja stała 8 h, bez wylogowania po bezczynności; UI nie reaguje automatycznie na wygaśnięcie (dopiero 401 przy akcji). | Czy wymagany timeout bezczynności i automatyczne przekierowanie? |
| 3 | Brak flagi `Secure` na ciasteczku. | Wymagane przed wdrożeniem poza localhost (HTTPS). |
| 4 | Brak limitów kwotowych (dziennych/jednorazowych) – jedyny limit to 9 999 999,99 zł i saldo. | Czy wymagane limity? |
| 5 | Brak dodatkowego uwierzytelnienia (SCA) przy przelewie. | Czy dla przelewów własnych wymagane? |
| 6 | Brak numeru/potwierdzenia operacji dla klienta, brak godziny w historii, brak salda po operacji. | Czy potrzebne potwierdzenie PDF/identyfikator? |
| 7 | Historia ograniczona do 25 pozycji, bez paginacji, filtrów i wyszukiwania. | Wymagana pełna historia? |
| 8 | Dane na ekranie nie odświeżają się same (inne sesje/karty). | Czy wymagane odświeżanie lub komunikat o nieaktualnych danych? |
| 9 | UI zakłada dokładnie 2 rachunki (domyślny cel przelewu = 2. rachunek, pasek podziału, etykiety). | Jak ma działać dla klienta z 1 lub >2 rachunkami? |
| 10 | Brak rejestracji, resetu hasła, zmiany hasła, wielu klientów w UI. | Poza zakresem demo? |
| 11 | Tytuł przelewu: brak ograniczeń znaków poza długością. | Czy wymagana lista dozwolonych znaków? |
| 12 | Dane historyczne demo nie sumują się do sald początkowych. | Czy ma to znaczenie dla szkoleń/testów? |
| 13 | Komunikaty UI i API różnią się dla kwoty 0 („Podaj kwotę większą od zera.” vs „Kwota musi być większa od zera.”). | Ujednolicić teksty? |

## Luki w asystencie
| # | Obserwacja |
|---|---|
| 1 | Rozpoznawanie po fragmentach słów – możliwe fałszywe dopasowania (np. „ostatnie saldo” → ostatni przelew). |
| 2 | Filtr rachunków oparty na stałych ID `daily`/`savings`. |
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

## Pokrycie testami (`test/bank.test.js`)
Pokryte: precyzja i walidacja kwot, logowanie/wylogowanie, przelew (salda, suma, historia), odrzucone przelewy bez zmian, trwałość zapisu i odczyt przez asystenta. Niepokryte automatycznie (wg przeglądu nazw testów): kontrola Origin/Content-Type, limity tytułu, zachowanie UI, współbieżność, wygasanie sesji.
