# F-03 Pulpit, F-04 Rachunki, F-05 Historia operacji

## Cel
Pokazanie klientowi aktualnych sald i ostatnich przelewów własnych.

## Zakres
Strona `/` dla zalogowanego klienta: powitanie, łączne saldo, podział środków, karty rachunków, lista operacji, nawigacja (Pulpit/Rachunki/Historia – kotwice na stronie), przycisk „Nowy przelew”, asystent, „Wyloguj”.

## Opis

### F-03 Pulpit
- Nagłówek „Dzień dobry, {imię}”; awatar = pierwsza litera imienia.
- **Łączne saldo** = suma sald wszystkich rachunków; podpis „Środki na N rachunkach”.
- **Podział środków** – pasek: udział Konta osobistego (pierwszy rachunek) w sumie, w %. Etykiety „Osobiste”/„Oszczędnościowe” są na stałe.
- Dane ładowane są po stronie serwera przy wejściu na stronę; po przelewie aktualizowane z odpowiedzi API.
- Stały znacznik „Tryb demonstracyjny”.

### F-04 Rachunki
Karta rachunku: nazwa, maska „•••• {ostatnie 4 cyfry}”, saldo w formacie `pl-PL` (np. „4 830,50 zł”). Kolejność wg pola `position`.

### F-05 Historia operacji
- Tytuł „Ostatnie operacje – Przelewy własne”.
- Pozycja: tytuł, „Rachunek źródłowy → docelowy”, kwota, data (strefa Europe/Warsaw, np. „1 gru 2026”).
- Maksymalnie **25** najnowszych przelewów; sortowanie malejąco po czasie utworzenia, a przy równym czasie – po kolejności zapisu.
- Pusta lista → „Brak operacji do wyświetlenia.”.
- Kwoty w historii są dodatnie, bez znaku kierunku; kierunek wynika ze strzałki źródło → cel.

## Reguły biznesowe
| ID | Reguła |
|---|---|
| RB-P1 | Klient widzi wyłącznie własne rachunki i przelewy (filtrowanie po `user_id`). |
| RB-P2 | Salda są liczone i przechowywane w groszach; formatowanie tylko przy prezentacji. |
| RB-P3 | Waluta zawsze PLN. |
| RB-P4 | Historia zawiera tylko przelewy własne (brak innych typów operacji). |

## Przypadki brzegowe
| # | Sytuacja | Zachowanie |
|---|---|---|
| 1 | Łączne saldo = 0 | Pasek podziału ustawiony na 50/50 (unika dzielenia przez zero). |
| 2 | Rachunki o saldzie 0 | Wyświetlane „0,00 zł”; przelew z takiego rachunku niemożliwy. |
| 3 | Więcej niż 25 przelewów | Starsze nie są widoczne w UI (brak paginacji, brak „pokaż więcej”). |
| 4 | Przelewy z tą samą sekundą | Porządek zachowany wg kolejności zapisu (`rowid`). |
| 5 | Klient z inną liczbą rachunków niż 2 | UI zakłada ≥1 rachunek na pulpicie i ≥2 w oknie przelewu; przy 1 rachunku okno przelewu zakończy się błędem, pasek podziału ma na stałe 2 etykiety. Obecnie nie występuje (jeden użytkownik, dwa rachunki). |
| 6 | Imię puste | Awatar wymaga pierwszego znaku imienia; puste imię powodowałoby brak litery. Obecnie niewystępujące (imię „Anna”). |
| 7 | Dane nieaktualne | UI nie odświeża się automatycznie. Przelew wykonany w innej karcie/sesji nie jest widoczny do przeładowania strony lub własnego przelewu (po którym UI dostaje świeże dane). |
| 8 | Dane demo w historii | 3 przelewy początkowe (1, 3 i 8 dni wstecz) – ich sumy **nie** odpowiadają saldom początkowym (dane ilustracyjne). |
| 9 | Zmiana strefy czasowej użytkownika | Daty zawsze w czasie warszawskim, niezależnie od przeglądarki; pokazywana tylko data, bez godziny. |
| 10 | Duże kwoty | Format z separatorem tysięcy (`useGrouping: always`), np. „12 500,00 zł”. |
| 11 | Nawigacja boczna | Linki to kotwice na tej samej stronie – nie ma osobnych ekranów. |
| 12 | Brak sesji przy wejściu | Zamiast pulpitu pokazywany ekran logowania (bez przekierowania, ten sam adres `/`). |

## Otwarte pytania
Brak godzin w historii, brak filtrów/wyszukiwania, brak paginacji, saldo po operacji nie jest prezentowane.
