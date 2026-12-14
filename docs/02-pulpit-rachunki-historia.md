# F-03 Pulpit, F-04 Rachunki, F-05 Historia operacji

## Cel
Pokazanie klientowi aktualnych sald, ostatnich przelewów własnych i odsetek oraz możliwość otwarcia konta inwestycyjnego.

## Zakres
Strona `/` dla zalogowanego klienta: powitanie, łączne saldo, podział środków, karty rachunków, lista operacji, nawigacja (Pulpit/Rachunki/Historia – kotwice na stronie), przycisk „Nowy przelew”, asystent, „Wyloguj”.

## Opis

### F-03 Pulpit
- Nagłówek „Dzień dobry, {imię}”; awatar = pierwsza litera imienia.
- **Łączne saldo** = suma sald wszystkich rachunków; podpis „Środki na N rachunkach”.
- **Podział środków** – pasek z jednym segmentem na każdy rachunek (udział w sumie, w %); etykiety „Osobiste”/„Oszczędnościowe”/„Inwestycyjne” wynikają z rodzaju rachunku, nie z pozycji.
- Dane ładowane są po stronie serwera przy wejściu na stronę (przed pokazaniem sald naliczane są zaległe odsetki konta inwestycyjnego); po przelewie i po otwarciu konta aktualizowane z odpowiedzi API.
- Stały znacznik „Tryb demonstracyjny”.

### F-04 Rachunki
Karta rachunku: nazwa, maska „•••• {ostatnie 4 cyfry}”, saldo w formacie `pl-PL` (np. „4 830,50 zł”). Kolejność wg pola `position`.
Konto inwestycyjne (rodzaj `investment`) pokazuje dodatkowo stawkę „5% rocznie”, oznaczenie „Tryb demonstracyjny”, zasadę naliczania („Odsetki naliczane codziennie od salda z końca poprzedniej doby.”), a po osiągnięciu maksymalnego salda informację o zatrzymaniu odsetek. Dopóki klient nie ma konta inwestycyjnego, pod kartami widoczna jest akcja „Otwórz konto inwestycyjne” (z potwierdzeniem) – endpoint `POST /api/accounts` (F-08). Po otwarciu UI pokazuje komunikat „Konto inwestycyjne zostało otwarte.”, a akcja znika; nowe konto ma saldo 0,00 zł i nazwę „Konto inwestycyjne”.

### F-05 Historia operacji
- Tytuł „Ostatnie operacje – Przelewy własne i odsetki”.
- Wpis „Odsetki” (typ `interest`): źródło „Bank”, cel „Konto inwestycyjne”, kwota ze znakiem „+”, podpis „za dobę {data}”.
- Pozycja: tytuł, „Rachunek źródłowy → docelowy”, kwota, data (strefa Europe/Warsaw, np. „1 gru 2026”).
- Maksymalnie **25** najnowszych wpisów (przelewy i odsetki łącznie; przy równym czasie odsetki przed przelewami, potem wg doby i kolejności zapisu); sortowanie malejąco po czasie utworzenia, a przy równym czasie – po kolejności zapisu.
- Pusta lista → „Brak operacji do wyświetlenia.”.
- Kwoty w historii są dodatnie, bez znaku kierunku; kierunek wynika ze strzałki źródło → cel.

## Reguły biznesowe
| ID | Reguła |
|---|---|
| RB-P1 | Klient widzi wyłącznie własne rachunki i przelewy (filtrowanie po `user_id`). |
| RB-P2 | Salda są liczone i przechowywane w groszach; formatowanie tylko przy prezentacji. |
| RB-P3 | Waluta zawsze PLN. |
| RB-P4 | Historia zawiera przelewy własne oraz wpisy „Odsetki” (kwota > 0, bez rachunku źródłowego; źródło prezentowane jako „Bank”). Odsetki za 0 gr nie tworzą wpisu. |

## Przypadki brzegowe
| # | Sytuacja | Zachowanie |
|---|---|---|
| 1 | Łączne saldo = 0 | Wszystkie segmenty paska mają 0% (stan neutralny, brak dzielenia przez zero). |
| 2 | Rachunki o saldzie 0 | Wyświetlane „0,00 zł”; przelew z takiego rachunku niemożliwy. |
| 3 | Więcej niż 25 przelewów | Starsze nie są widoczne w UI (brak paginacji, brak „pokaż więcej”). |
| 4 | Przelewy z tą samą sekundą | Porządek zachowany wg kolejności zapisu (`rowid`). |
| 5 | Klient z inną liczbą rachunków niż 2 | Pasek i etykiety obsługują dowolną liczbę rachunków (2 lub 3). Okno przelewu nadal wymaga ≥2 rachunków (domyślnie: źródło = 1., cel = 2. rachunek). |
| 6 | Imię puste | Awatar wymaga pierwszego znaku imienia; puste imię powodowałoby brak litery. Obecnie niewystępujące (imię „Anna”). |
| 7 | Dane nieaktualne | UI nie odświeża się automatycznie. Przelew wykonany w innej karcie/sesji nie jest widoczny do przeładowania strony lub własnego przelewu (po którym UI dostaje świeże dane). |
| 8 | Dane demo w historii | 3 przelewy początkowe (1, 3 i 8 dni wstecz) – ich sumy **nie** odpowiadają saldom początkowym (dane ilustracyjne). |
| 9 | Zmiana strefy czasowej użytkownika | Daty zawsze w czasie warszawskim, niezależnie od przeglądarki; pokazywana tylko data, bez godziny. |
| 10 | Duże kwoty | Format z separatorem tysięcy (`useGrouping: always`), np. „12 500,00 zł”. |
| 11 | Nawigacja boczna | Linki to kotwice na tej samej stronie – nie ma osobnych ekranów. |
| 12 | Brak sesji przy wejściu | Zamiast pulpitu pokazywany ekran logowania (bez przekierowania, ten sam adres `/`). |

## Otwarte pytania
Brak godzin w historii, brak filtrów/wyszukiwania, brak paginacji, saldo po operacji nie jest prezentowane.
