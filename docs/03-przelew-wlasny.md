# F-06 Przelew własny

## Cel
Przesunięcie środków między dwoma rachunkami tego samego klienta, z potwierdzeniem, atomowym księgowaniem i ochroną przed duplikatem.

## Zakres
Okno „Nowy przelew” (formularz + ekran potwierdzenia), `POST /api/transfers`, walidacje w UI i na serwerze, księgowanie, historia. Poza zakresem: przelewy zewnętrzne, harmonogram, limity, anulowanie. (Szersza analiza: `analysis/analiza-systemowa-modul-platnosci.md`.)

## Przepływ główny
1. **Nowy przelew** otwiera okno modalne. Domyślnie: źródło = 1. rachunek, cel = 2. rachunek.
2. Klient wybiera rachunki, wpisuje kwotę (PLN) i opcjonalny tytuł (max 100 znaków). Pod polem „Dostępne środki” – saldo źródła.
3. **Sprawdź przelew** – walidacja w przeglądarce; przy sukcesie generowany jest `requestId` (UUID) i pokazuje się podsumowanie (z rachunku, na rachunek, tytuł, kwota).
4. **Potwierdź przelew** wysyła `POST /api/transfers`; **Wróć** wraca do formularza.
5. Serwer w jednej transakcji: sprawdza duplikat → sprawdza rachunki i saldo → obciąża źródło → uznaje cel → zapisuje przelew → zwraca świeże salda i historię.
6. UI zamyka okno, aktualizuje dane i pokazuje „Przelew wykonany. Salda zostały zaktualizowane.”.

## Specyfikacja pól
| Pole | Wymagane | Reguła |
|---|---|---|
| Rachunek źródłowy | tak | identyfikator rachunku klienta; różny od docelowego |
| Rachunek docelowy | tak | identyfikator rachunku klienta; różny od źródłowego |
| Kwota | tak | tekst: 1–7 cyfr całkowitych, opcjonalnie `,` lub `.` i 1–2 cyfry ułamka; > 0; zakres 0,01 – 9 999 999,99 PLN |
| Tytuł | nie | po obcięciu spacji max 100 znaków; pusty → „Przelew własny” |
| requestId | tak (generuje UI) | 36 znaków z `[a-f0-9-]` |

## Reguły biznesowe
| ID | Reguła | Kod błędu |
|---|---|---|
| RB-01 | Dwa różne rachunki (UI, serwer, baza). | 400 „Wybierz dwa różne rachunki.” |
| RB-02 | Oba rachunki muszą należeć do zalogowanego klienta. | 404 „Nie znaleziono wybranych rachunków.” |
| RB-03 | Kwota o maks. 2 miejscach po przecinku, > 0. | 400 „Podaj kwotę w PLN z maksymalnie dwoma miejscami po przecinku.” / „Kwota musi być większa od zera.” |
| RB-04 | Saldo źródła ≥ kwota (brak debetu; dodatkowo `CHECK balance ≥ 0` w bazie). | 409 „Brak wystarczających środków na rachunku.” |
| RB-05 | Obciążenie i uznanie wykonywane atomowo; suma sald klienta się nie zmienia. | – |
| RB-06 | Tytuł max 100 znaków; pusty zastępowany domyślnym. | 400 „Tytuł może mieć maksymalnie 100 znaków.” |
| RB-07 | Idempotentność: ten sam `requestId` + te same parametry → przelew wykonany **raz**; ponowienie zwraca aktualny stan (200). | – |
| RB-08 | Ten sam `requestId` z innymi parametrami jest odrzucany. | 409 „Identyfikator przelewu został już użyty dla innej operacji.” |
| RB-09 | Niepoprawny `requestId`. | 400 „Odśwież formularz i ponów próbę.” |

Kolejność kontroli na serwerze: rachunki różne → tytuł → requestId → format kwoty/zero → (transakcja) duplikat → istnienie rachunków → saldo → maksymalne saldo konta inwestycyjnego (9 999 999,99 zł; 409 „Przekroczono maksymalne saldo konta inwestycyjnego (9 999 999,99 zł).”). Przed kontrolami, w tej samej transakcji, naliczane są zaległe odsetki konta inwestycyjnego.

## Przypadki brzegowe

### Kwota
| Wejście | Wynik |
|---|---|
| `125,50`, `125.5`, `125` | OK (12 550 / 12 550 / 12 500 gr). |
| `0`, `0,00` | Odrzucone (UI: „Podaj kwotę większą od zera.”; API: „Kwota musi być większa od zera.”). |
| `0,001`, `1,234` | Odrzucone (>2 miejsca po przecinku). |
| `-5`, `+5`, `.50`, `5.`, `1 000`, `1e3`, `abc`, puste | Odrzucone (format). W UI dodatkowo blokuje je atrybut pattern pola. |
| `12345678` (8 cyfr) | Odrzucone (limit 7 cyfr). |
| `007`, `0005,5` | Akceptowane (zera wiodące są dozwolone; 7 zł / 5,50 zł). |
| Kwota jako liczba JSON (nie tekst) wysłana bezpośrednio do API | Odrzucona (musi być tekstem). |
| Kwota ze spacjami na brzegach | API obcina spacje i akceptuje. |
| Kwota równa saldu | OK; saldo źródła = 0,00. |
| Kwota o 1 gr większa niż saldo | 409 brak środków. |

### Rachunki
| Sytuacja | Zachowanie |
|---|---|
| Wybór tego samego rachunku w obu listach | UI automatycznie zamienia drugi rachunek (swap), więc stan niepoprawny nie powstaje w formularzu. |
| API: te same ID | 400 – sprawdzane przed istnieniem rachunków. |
| API: ID rachunku innego klienta lub nieistniejące | 404 (nie ujawnia, czy rachunek istnieje u innego klienta). |
| API: ID nie jest tekstem / brak | 400 „Wybierz dwa różne rachunki.”. |
| Kierunek odwrotny (oszczędnościowe → osobiste) | Dozwolony bez ograniczeń. |

### Konto inwestycyjne
| Sytuacja | Zachowanie |
|---|---|
| Wpłata w dobie D (także w dobie otwarcia konta) | Nie zmienia odsetek za dobę D; środki zarabiają od doby D+1. |
| Wypłata po przerwie w korzystaniu z aplikacji | Najpierw naliczane są zaległe odsetki od dotychczasowego salda, potem wykonywana jest wypłata. |
| Wpłata przekraczająca maksymalne saldo (9 999 999,99 zł) | 409, przelew odrzucony w całości, salda bez zmian. Wpłata dokładnie do limitu jest dozwolona. |
| Wypłata z konta o saldzie na limicie | Dozwolona; po niej odsetki są ponownie naliczane. |
| Ponowienie przelewu z tym samym `requestId` po osiągnięciu limitu | 200, bez ponownego sprawdzania limitu (duplikat sprawdzany przed saldem i limitem). |

### Idempotentność i ponowienia
| Sytuacja | Zachowanie |
|---|---|
| Podwójne kliknięcie „Potwierdź” | Przycisk blokowany; nawet gdyby poszły 2 żądania – drugie ma ten sam `requestId` i nie księguje ponownie. |
| Błąd sieci/timeout po stronie klienta | Okno pozostaje otwarte z komunikatem; ponowne „Potwierdź” używa **tego samego** `requestId` – bezpieczne, jeśli pierwszy przelew jednak przeszedł. |
| Ponowienie po sukcesie z identycznymi danymi | 200, stan bez zmian (przelew nie dubluje się). |
| Ponowienie z inną kwotą/tytułem/rachunkami | 409. |
| „Wróć” i ponowne „Sprawdź” | Generowany **nowy** `requestId` – to nowy przelew (świadoma decyzja klienta). |
| Wygasanie `requestId` | Brak wygasania; `requestId` jest unikalny na zawsze (per klient). |
| Ponowienie, gdy saldo już się zmieniło | Duplikat sprawdzany przed saldem → 200, bez błędu „brak środków”. |
| Tytuł pusty przy ponowieniu vs „Przelew własny” | Porównywany tytuł po normalizacji, więc traktowane jako identyczne. |

### Współbieżność
- Transakcja `BEGIN IMMEDIATE` serializuje zapisy; dwa równoległe przelewy z tego samego rachunku nie mogą przekroczyć salda (drugi dostanie 409).
- Blokada bazy oczekuje do 5 s; po przekroczeniu żądanie zakończy się ogólnym błędem 500.
- Błąd w trakcie księgowania → `ROLLBACK`, brak częściowych zmian (testy: odrzucone przelewy nie zmieniają sald ani historii).

### UI/dostępność
| Sytuacja | Zachowanie |
|---|---|
| Esc / „×” podczas wysyłania | Zablokowane do końca żądania (Esc); „×” nieaktywny. |
| Zamknięcie okna przed potwierdzeniem | Dane formularza są tracone; nic nie jest zapisane. |
| UI sprawdza saldo na danych lokalnych | Przy nieaktualnym UI serwer jest ostatecznym arbitrem (409). |
| Tytuł > 100 znaków | Pole ogranicza wpis (maxLength); API odrzuca dłuższy. |
| Tytuł z samymi spacjami | Traktowany jak pusty → „Przelew własny”. |
| Tytuł z HTML/znakami specjalnymi | Zapisywany jak tekst, wyświetlany bez interpretacji (React escapuje). |
| Brak walidacji treści tytułu poza długością | Dozwolone dowolne znaki (w tym emoji; długość liczona w znakach JS). |

## Dane zapisywane
Identyfikator przelewu (UUID generowany przez serwer), klient, rachunek źródłowy/docelowy, kwota w groszach, tytuł (po normalizacji), czas utworzenia (ISO, UTC), `requestId`. Brak zapisu salda po operacji ani statusu.

## Otwarte pytania
Zob. [07-otwarte-pytania-i-luki.md](07-otwarte-pytania-i-luki.md): limity kwot dziennych, potwierdzenie SCA, numer/potwierdzenie operacji dla klienta, dopuszczalne znaki w tytule.
