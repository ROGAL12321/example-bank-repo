# F-07 Asystent czatowy

## Cel
Szybkie odpowiedzi na proste pytania o saldo, ostatni przelew i sposób wykonania przelewu.

## Zakres
Panel „Asystent Brzeg” (tryb lokalny), `POST /api/chat`. Asystent **nie** wykonuje operacji – tylko czyta dane klienta i podaje instrukcje. Opiera się na regułach (wyrażenia regularne), nie na AI/LLM.

## Opis
- Otwarcie: przycisk „Asystent” (menu) lub „Asystent Brzeg” (pływający); zamknięcie: „×” lub Esc w panelu.
- Powitanie i trzy podpowiedzi: „Jakie mam saldo?”, „Ostatni przelew”, „Jak przelać środki?”.
- Wiadomość: max 500 znaków, wysyłana przyciskiem lub Enter. Podczas oczekiwania „Sprawdzam…”.
- Historia rozmowy żyje tylko w pamięci karty (znika po zamknięciu panelu lub przeładowaniu strony).

### Logika rozpoznawania
Tekst jest zamieniany na małe litery, bez polskich znaków diakrytycznych (ł → l). Reguły sprawdzane **w tej kolejności** – wygrywa pierwsza pasująca:
| # | Warunek (fragmenty w tekście) | Odpowiedź |
|---|---|---|
| 1 | `ostatn`, `histori`, `operacj` | Ostatni przelew: kwota, data, „z X na Y”; brak przelewów → „Nie masz jeszcze żadnych operacji.” |
| 2 | `sald`, `srodk`, „ile/stan … kon”, `rachunk` **i jednocześnie brak** `przelew`/`przelac` | Salda: `inwestycyj` → tylko inwestycyjne; `oszczed` → tylko oszczędnościowe; `osobis` → tylko osobiste; inaczej oba (każdy w osobnej linii) |
| 3 | `przelew`, `przelac`, `przenies`, `wyslac` | Instrukcja wykonania przelewu w formularzu |
| 4 | brak dopasowania | Komunikat o możliwościach asystenta |

## Reguły biznesowe
| ID | Reguła |
|---|---|
| RB-C1 | Asystent wymaga zalogowania; widzi tylko dane zalogowanego klienta. |
| RB-C2 | Asystent nie wykonuje przelewów ani żadnych zmian. |
| RB-C3 | Wiadomość niepusta (po obcięciu spacji) i ≤ 500 znaków. |

## Przypadki brzegowe
| # | Wiadomość / sytuacja | Zachowanie |
|---|---|---|
| 1 | „Jakie mam saldo?” | Oba rachunki z saldami. |
| 2 | „Saldo oszczędnościowe”, „stan konta osobistego” | Filtrowanie po jednym rachunku. |
| 3 | „Saldo osobiste i oszczędnościowe” | Tylko **oszczędnościowe** (reguła oszczędnościowe ma pierwszeństwo). |
| 4 | „Ostatnie saldo” / „historia salda” | Reguła 1 wygrywa → ostatni przelew, nie saldo. |
| 5 | „Ile mam środków na przelew?” | Zawiera „przelew” → reguła 2 pominięta → instrukcja przelewu, nie saldo. |
| 6 | „Wykonaj przelew 100 zł” | Tylko instrukcja; przelew **nie** jest wykonywany. |
| 7 | Wielkie litery, brak polskich znaków („SALDO”, „srodki”) | Rozpoznawane. |
| 8 | Literówki, inne słowa („hej”, „kredyt”) | Komunikat domyślny. |
| 9 | Pytanie o kilka rzeczy naraz | Odpowiedź tylko na pierwszą dopasowaną regułę. |
| 10 | Brak przelewów | „Nie masz jeszcze żadnych operacji.” |
| 11 | Wiadomość 501+ znaków / pusta / nie-tekst (API) | 400 „Wpisz wiadomość o długości do 500 znaków.”. Pole UI ma `maxLength=500`. |
| 12 | Wiadomość składająca się ze spacji | UI: przycisk wysyłania nieaktywny; API: 400. |
| 13 | Wygasła sesja | Odpowiedź asystenta zawiera komunikat błędu (np. „Zaloguj się ponownie, aby kontynuować.”). |
| 14 | Błąd sieci/serwera | W czacie pojawia się komunikat błędu jako wiadomość asystenta. |
| 15 | Klikanie podpowiedzi w trakcie oczekiwania | Zablokowane (`busy`). |
| 16 | Rozpoznawanie rachunków | Po rodzaju rachunku (`daily`, `savings`, `investment`). „Ostatni przelew” pomija wpisy „Odsetki”. Asystent nie otwiera kont ani nie wykonuje przelewów. |
| 17 | Odpowiedź po przelewie w tej samej sesji | Asystent czyta bazę przy każdym pytaniu, więc zawsze podaje aktualne dane (nawet jeśli UI nie jest odświeżony). |
| 18 | Dopasowania częściowe | Reguły szukają fragmentów słów, np. „rachunkowość” → reguła salda. |

## Otwarte pytania
Brak rozpoznawania kwot/dat/rachunków w pytaniu, brak historii rozmowy po przeładowaniu, brak obsługi języków innych niż polski.
