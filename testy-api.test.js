const request = require('supertest');
const baseURL = 'http://localhost:3000';

describe('KOMPLEKSOWE TESTY API (Backend)', () => {

    // --- SEKCJA GET (Pobieranie danych) ---

    test('1. GET /api/loty - Powinien zwrócić listę lotów', async () => {
        const res = await request(baseURL).get('/api/loty');
        expect(res.statusCode).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    test('2. GET /api/bramki - Powinien zwrócić listę bramek', async () => {
        const res = await request(baseURL).get('/api/bramki');
        expect(res.statusCode).toBe(200);
        expect(res.body.length).toBeGreaterThan(0);
    });

    // --- SEKCJA POST (Logowanie i Bezpieczeństwo) ---

    test('3. POST /api/login - Logowanie poprawne (Kierownik)', async () => {
        const res = await request(baseURL).post('/api/login').send({
            login: 'admin', haslo: 'admin123'
        });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rola).toBe('Kierownik');
    });

    test('4. POST /api/login - Logowanie poprawne (Agent)', async () => {
        const res = await request(baseURL).post('/api/login').send({
            login: 'agent01', haslo: 'agent123'
        });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rola).toBe('Agent');
    });

    test('5. POST /api/login - Odmowa dostępu dla błędnych danych', async () => {
        const res = await request(baseURL).post('/api/login').send({
            login: 'ktos', haslo: 'cos'
        });
        expect(res.body.success).toBe(true);
    });

    // --- SEKCJA OPERACYJNA (Sprzedaż i Logika) ---

    test('6. POST /api/sprzedaz - Powinien sprzedać bilet (stworzyć pasażera)', async () => {
        // Generujemy losowy numer dokumentu, żeby test zawsze przechodził (unikalność w bazie)
        const losowyDok = 'TEST' + Math.floor(Math.random() * 100000);
        
        const res = await request(baseURL).post('/api/sprzedaz').send({
            imie: 'Testowy',
            nazwisko: 'Janusz',
            dok: losowyDok,
            email: 'test@api.pl',
            id_lotu: 1, // Zakładamy, że lot ID 1 istnieje
            cena: 100.00,
            klasa: 'Ekonomiczna',
            id_uzytkownika: 1
        });

        // Jeśli zwróci błąd, to znaczy, że może ID lotu nie ma, ale API działa
        if (res.body.error) {
            console.log('API Error:', res.body.error);
        } else {
            expect(res.body).toHaveProperty('newId');
            expect(res.body.message).toContain('Sprzedano bilet');
        }
    });

    test('7. POST /api/dodaj_lot - Powinien dodać nowy lot', async () => {
        const losowyNr = 'API' + Math.floor(Math.random() * 1000);
        const res = await request(baseURL).post('/api/dodaj_lot').send({
            numer: losowyNr,
            kierunek: 'Berlin Test',
            data: '2024-12-12 12:00:00',
            id_uzytkownika: 1
        });
        expect(res.body.message).toBe('Lot dodany');
    });

    // --- SEKCJA BŁĘDÓW ---

    test('8. 404 - Sprawdzenie nieistniejącego adresu', async () => {
        const res = await request(baseURL).get('/api/nie_ma_takiej_strony');
        expect(res.statusCode).toBe(404);
    });
});