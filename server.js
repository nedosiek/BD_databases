const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Konfiguracja bazy
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'lotnisko'
});

db.connect(err => {
    if (err) console.error('Błąd bazy:', err);
    else console.log('Połączono z bazą lotnisko!');
});

// --- API ---

// 1. Logowanie
app.post('/api/login', (req, res) => {
    const { login, haslo } = req.body;
    const sql = 'SELECT * FROM uzytkownicy WHERE login = ? AND haslo = ?';
    db.query(sql, [login, haslo], (err, results) => {
        if (err) return res.status(500).json(err);
        if (results.length > 0) res.json({ success: true, user: results[0] });
        else res.json({ success: false, message: 'Błędne dane logowania' });
    });
});

// 2. Pobieranie listy lotów
app.get('/api/loty', (req, res) => {
    const sql = `SELECT l.*, b.numer_bramki 
                 FROM loty l 
                 LEFT JOIN bramki b ON l.id_bramki = b.id_bramki`;
    db.query(sql, (err, results) => {
        if (err) res.status(500).json(err);
        else res.json(results);
    });
});

// 3. Lista bramek do wyboru
app.get('/api/bramki', (req, res) => {
    db.query('SELECT * FROM bramki', (err, results) => {
        if (err) res.status(500).json(err);
        else res.json(results);
    });
});

// --- FUNKCJE AGENTA ---

// Sprzedaż biletu
app.post('/api/sprzedaz', (req, res) => {
    const { imie, nazwisko, dok, email, id_lotu, cena, klasa, id_uzytkownika } = req.body;

    // WALIDACJA
    if (!imie || !nazwisko || !dok) {
        return res.status(400).json({ error: 'Błąd: Imię, nazwisko i dokument są wymagane!' });
    }
    if (parseFloat(cena) <= 0) {
        return res.status(400).json({ error: 'Błąd: Cena musi być większa niż 0!' });
    }

    const sqlPasazer = 'INSERT IGNORE INTO pasazerowie (imie, nazwisko, numer_dokumentu, email) VALUES (?, ?, ?, ?)';
    db.query(sqlPasazer, [imie, nazwisko, dok, email], (err, result) => {
        if (err) return res.status(500).json({ error: 'Błąd bazy danych przy pasażerze' });

        db.query('SELECT id_pasazera FROM pasazerowie WHERE numer_dokumentu = ?', [dok], (err, resP) => {
            if (err || resP.length === 0) return res.status(500).json({ error: 'Błąd: Nie udało się znaleźć pasażera' });
            
            const id_p = resP[0].id_pasazera;
            const sqlBilet = 'INSERT INTO bilety (id_pasazera, id_lotu, cena, klasa) VALUES (?, ?, ?, ?)';
            
            db.query(sqlBilet, [id_p, id_lotu, cena, klasa], (err, resBilet) => {
                if (err) return res.status(500).json({ error: 'Błąd bazy: Sprawdź czy wybrany lot istnieje!' });
                
                logOperacje(id_uzytkownika, `Sprzedano bilet ID ${resBilet.insertId}`);
                res.json({ message: 'Sprzedano bilet!', newId: resBilet.insertId });
            });
        });
    });
});

// Odprawa
app.post('/api/odprawa', (req, res) => {
    const { id_biletu, id_uzytkownika } = req.body;

    // WALIDACJA DANYCH WEJŚCIOWYCH
    if (!id_biletu) {
        return res.status(400).json({ error: 'Błąd: Musisz podać ID biletu!' });
    }
    if (parseInt(id_biletu) < 1) {
        return res.status(400).json({ error: 'Błąd: ID biletu nie może być ujemne ani zerowe!' });
    }

    // ZAPYTANIE DO BAZY
    db.query('UPDATE bilety SET status_odprawy = 1 WHERE id_biletu = ?', [id_biletu], (err, result) => {
        if (err) return res.status(500).json({ error: 'Błąd bazy danych' });
        
        // WALIDACJA LOGICZNA (Czy coś się zmieniło?)
        if (result.affectedRows === 0) {
            // To oznacza, że bilet o takim ID nie istnieje w tabeli!
            return res.status(404).json({ error: `Błąd: Bilet o ID ${id_biletu} nie istnieje w bazie!` });
        }

        logOperacje(id_uzytkownika, `Odprawiono bilet ID: ${id_biletu}`);
        res.json({ message: 'Pasażer odprawiony pomyślnie' });
    });
});

// Kontrola bagażu
app.post('/api/bagaz', (req, res) => {
    const { id_biletu, waga, status, uwagi, id_uzytkownika } = req.body;

    // WALIDACJA
    if (!id_biletu) return res.status(400).json({ error: 'Błąd: Brak ID biletu!' });
    if (!waga || parseFloat(waga) <= 0) return res.status(400).json({ error: 'Błąd: Waga musi być liczbą dodatnią!' });
    if (parseFloat(waga) > 50) return res.status(400).json({ error: 'Błąd: Bagaż jest zbyt ciężki (max 50kg)!' });

    // Najpierw sprawdzamy czy bilet istnieje (żeby nie dodać bagażu do ducha)
    db.query('SELECT id_biletu FROM bilety WHERE id_biletu = ?', [id_biletu], (err, check) => {
        if (check.length === 0) return res.status(404).json({ error: `Błąd: Nie można dodać bagażu. Bilet ID ${id_biletu} nie istnieje!` });

        const sql = 'INSERT INTO bagaze (id_biletu, waga, status_kontroli, uwagi_kontroli) VALUES (?, ?, ?, ?)';
        db.query(sql, [id_biletu, waga, status, uwagi], (err, result) => {
            if (err) return res.status(500).json({ error: 'Błąd bazy danych' });
            
            logOperacje(id_uzytkownika, `Dodano bagaż do biletu ID: ${id_biletu}`);
            res.json({ message: 'Bagaż zarejestrowany', newId: result.insertId });
        });
    });
});

// --- FUNKCJE KIEROWNIKA ---

// Dodawanie lotu
app.post('/api/dodaj_lot', (req, res) => {
    const { numer, kierunek, data, id_uzytkownika } = req.body;

    if (!numer || !kierunek || !data) {
        return res.status(400).json({ error: 'Błąd: Wszystkie pola (Numer, Kierunek, Data) są wymagane!' });
    }

    const sql = "INSERT INTO loty (numer_lotu, kierunek_docelowy, data_wylotu) VALUES (?, ?, ?)";
    db.query(sql, [numer, kierunek, data], (err, result) => {
        if (err) return res.status(500).json({ error: 'Błąd: Taki numer lotu może już istnieć!' });
        
        logOperacje(id_uzytkownika, `Zaplanowano nowy lot: ${numer}`);
        res.json({ message: 'Lot dodany' });
    });
});

// Przypisanie bramki z walidacją czasu
app.post('/api/bramka', (req, res) => {
    const { numer_lotu, id_bramki, id_uzytkownika } = req.body;

    // 1. Зobierz datę wylotu tego lotu
    db.query('SELECT data_wylotu FROM loty WHERE numer_lotu = ?', [numer_lotu], (err, resLot) => {
        if (err || resLot.length === 0) return res.status(500).json({ error: 'Nie znaleziono lotu' });
        
        const dataLotu = resLot[0].data_wylotu;

        // 2. Sprawdź czy bramka jest wolna w oknie +/- 45 minut od daty lotu
        // SQL: Czy istnieje inny lot na tej bramce, gdzie różnica czasu < 45 min?
        const sqlCheck = `
            SELECT numer_lotu FROM loty 
            WHERE id_bramki = ? 
            AND numer_lotu != ? 
            AND ABS(TIMESTAMPDIFF(MINUTE, data_wylotu, ?)) < 45
        `;

        db.query(sqlCheck, [id_bramki, numer_lotu, dataLotu], (err, resZajete) => {
            if (err) return res.status(500).json(err);

            if (resZajete.length > 0) {
                // Kolizja!
                return res.json({ 
                    error: `Bramka zajęta! Kolizja z lotem ${resZajete[0].numer_lotu} (wymagany odstęp 45 min)` 
                });
            }

            // 3. Jeśli czysto -> Przypisz
            db.query('UPDATE loty SET id_bramki = ? WHERE numer_lotu = ?', [id_bramki, numer_lotu], (err, result) => {
                if (err) return res.status(500).json(err);
                logOperacje(id_uzytkownika, `Przypisano bramkę ${id_bramki} do lotu ${numer_lotu}`);
                res.json({ message: 'Bramka przypisana pomyślnie!' });
            });
        });
    });
});

// --- PODGLĄD BAZY (DLA CIEBIE) ---
app.get('/api/tabela/:nazwa', (req, res) => {
    const nazwa = req.params.nazwa;
    // Zabezpieczenie: dozwolone tylko konkretne nazwy tabel
    const dozwolone = ['uzytkownicy', 'loty', 'bilety', 'pasazerowie', 'bagaze', 'bramki', 'operacje_log'];
    if (!dozwolone.includes(nazwa)) return res.status(403).json({ error: 'Niedozwolona tabela' });

    db.query(`SELECT * FROM ${nazwa}`, (err, results) => {
        if (err) res.status(500).json(err);
        else res.json(results);
    });
});

// Helper: Funkcja logowania operacji (F14)
function logOperacje(userId, opis) {
    if (!userId) return;
    const sql = 'INSERT INTO operacje_log (id_uzytkownika, opis_operacji) VALUES (?, ?)';
    db.query(sql, [userId, opis], err => {
        if (err) console.error('Błąd logowania operacji', err);
    });
}

// Start
app.listen(3000, () => console.log('Serwer działa na http://localhost:3000'));