# Brzeg Bank

Fikcyjna aplikacja bankowa do szkolenia AI Assisted Development. Interfejs jest po polsku, a wszystkie rachunki, salda i operacje są demonstracyjne.

## Uruchomienie

Zainstaluj Node.js 24 lub nowszy. W katalogu projektu uruchom:

```sh
npm ci
npm run dev
```

Otwórz [http://127.0.0.1:3000](http://127.0.0.1:3000). Jednorazowe pobranie zależności wymaga internetu. Aplikacja w czasie działania używa wyłącznie lokalnych zasobów.

Na ekranie logowania wybierz **Uzupełnij danymi demo** albo wpisz ręcznie:

- E-mail: `demo@brzeg.local`
- Hasło: `BrzegDemo2026!`

## Co można zrobić

- Zalogować się, sprawdzić łączne saldo i salda dwóch rachunków, a potem się wylogować.
- Przelać środki między własnymi rachunkami. Formularz ma etap potwierdzenia, a wynik widać w saldach i historii. Kwoty są zapisywane w groszach, a księgowanie obu stron odbywa się w jednej transakcji SQLite.
- Zapytać lokalnego chatbota o saldo, ostatni przelew lub instrukcję przelewu. Asystent opiera się na prostych regułach i odczycie bazy. Przelew wykonuje się w formularzu.

Sesje, rachunki i historia są przechowywane w `data/bank.sqlite`, który powstaje przy pierwszym użyciu. Nową bazę do osobnego ćwiczenia można wskazać przez zmienną `BRZEG_DB_PATH`. Aby zacząć od danych demonstracyjnych w istniejącym katalogu, zatrzymaj aplikację, zmień nazwę katalogu `data` i uruchom aplikację ponownie.

## Weryfikacja

```sh
npm test
npm run build
npm start
```

`lib/bank.js` zawiera logikę sesji i transferów, `lib/chat.js` logikę asystenta, `app/api/` obsługę HTTP, a `app/bank-ui.js` ekrany użytkownika. Testy obejmują autoryzację, precyzję kwot, błędy przelewów, ponowienie żądania i zapis danych po otwarciu bazy od nowa.

Wspólne dane logowania są publiczne i przeznaczone do lokalnej demonstracji. Serwer nasłuchuje na adresie loopback.
