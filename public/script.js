const API_URL = 'http://localhost:3000/api';
let currentUser = null;

// --- NAWIGACJA ---
function pokazSekcje(nazwa) {
    document.querySelectorAll('section').forEach(s => s.classList.add('hidden'));
    document.getElementById(`section-${nazwa}`).classList.remove('hidden');
    
    if (nazwa === 'dashboard') generujPanelRoli();
    if (nazwa === 'home') pobierzLotyPubliczne();
}

function aktualizujMenu() {
    const zalogowany = !!currentUser;
    document.getElementById('menu-login').classList.toggle('hidden', zalogowany);
    document.getElementById('menu-role').classList.toggle('hidden', !zalogowany);
    document.getElementById('menu-logout').classList.toggle('hidden', !zalogowany);
    if (zalogowany) document.getElementById('user-role-display').innerText = currentUser.rola;
}

// --- LOGOWANIE ---
async function zaloguj() {
    const login = document.getElementById('login-input').value;
    const haslo = document.getElementById('pass-input').value;

    const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, haslo })
    });
    const data = await res.json();

    if (data.success) {
        currentUser = data.user;
        aktualizujMenu();
        pokazSekcje('dashboard');
    } else {
        document.getElementById('login-error').innerText = data.message;
    }
}

function wyloguj() {
    currentUser = null;
    aktualizujMenu();
    pokazSekcje('home');
}

// --- DASHBOARD (Panel Sterowania) ---
function generujPanelRoli() {
    const container = document.getElementById('dashboard-actions');
    const title = document.getElementById('dashboard-title');
    container.innerHTML = '';
    title.innerText = `Witaj, ${currentUser.imie} (${currentUser.rola})`;

    // Zmienne pomocnicze
    const isAgent = currentUser.rola === 'Agent';
    const isManager = currentUser.rola === 'Kierownik';

    // 1. FUNKCJE AGENTA (Widzi je Agent ORAZ Kierownik)
    if (isAgent || isManager) {
        stworzKafelek('Sprzedaż Biletu', 'modalSprzedaz');
        stworzKafelek('Odprawa Pasażera', 'modalOdprawa');
        stworzKafelek('Rejestracja Bagażu', 'modalBagaz');
    }

    // 2. FUNKCJE KIEROWNIKA (Widzi tylko Kierownik)
    if (isManager) {
        stworzKafelek('Planowanie Lotu', 'modalDodajLot');
        stworzKafelek('Przydział Bramki', 'modalBramka');
        stworzKafelek('PODGLĄD BAZY DANYCH', 'modalBaza'); // <-- TO O CO PYTAŁEŚ
    }
}

function stworzKafelek(tytul, akcja) {
    const div = document.createElement('div');
    div.className = 'action-card';
    div.innerHTML = `<h3>${tytul}</h3>`;
    div.onclick = () => otworzModal(akcja, tytul);
    document.getElementById('dashboard-actions').appendChild(div);
}

// Zmodernizowana funkcja otwierania okienek z listami rozwijanymi
async function otworzModal(typ, tytul) {
    const modal = document.getElementById('modal-overlay');
    const body = document.getElementById('modal-body');
    document.getElementById('modal-title').innerText = tytul;
    modal.classList.remove('hidden');
    body.innerHTML = 'Ładowanie danych...'; // Loading state

    let html = '';

    // Pobieramy dane potrzebne do list (loty i bramki)
    let loty = [];
    let bramki = [];
    
    // Jeśli potrzebujemy listy lotów lub bramek, pobierz je z API
    if (['modalSprzedaz', 'modalBramka'].includes(typ)) {
        try {
            const resL = await fetch(`${API_URL}/loty`);
            loty = await resL.json();
        } catch(e) { console.error(e); }
    }
    if (typ === 'modalBramka') {
        try {
            const resB = await fetch(`${API_URL}/bramki`);
            bramki = await resB.json();
        } catch(e) { console.error(e); }
    }

    // --- GENEROWANIE HTML ---

    // 1. Sprzedaż: Wybór lotu z listy zamiast wpisywania ID
    if (typ === 'modalSprzedaz') {
        // Tworzymy opcje do selecta
        const opcjeLotow = loty.map(l => 
            `<option value="${l.id_lotu}">${l.numer_lotu} - ${l.kierunek_docelowy} (${new Date(l.data_wylotu).toLocaleString()})</option>`
        ).join('');

        html = `
            <input type="text" id="s-imie" placeholder="Imię">
            <input type="text" id="s-nazw" placeholder="Nazwisko">
            <input type="text" id="s-dok" placeholder="Numer Dokumentu (PESEL)">
            <input type="email" id="s-email" placeholder="Email">
            <hr>
            <label>Wybierz Lot:</label>
            <select id="s-lot" style="width:100%; padding:10px; margin-bottom:10px;">
                ${opcjeLotow}
            </select>
            <input type="number" id="s-cena" placeholder="Cena (np. 200.00)">
            <select id="s-klasa"><option>Ekonomiczna</option><option>Biznes</option></select>
            <p id="modal-error" style="color:red; font-weight:bold; margin: 10px 0; min-height: 20px;"></p>
            <button onclick="apiSprzedaz()">Sprzedaj Bilet</button>
        `;
    } 
    // 2. Przydział Bramki: Wybór Lotu i Wybór Bramki
    else if (typ === 'modalBramka') {
        const opcjeLotow = loty.map(l => `<option value="${l.numer_lotu}">${l.numer_lotu} (${l.kierunek_docelowy})</option>`).join('');
        const opcjeBramek = bramki.map(b => `<option value="${b.id_bramki}">Bramka ${b.numer_bramki} (Strefa ${b.strefa})</option>`).join('');

        html = `
            <label>Wybierz Lot:</label>
            <select id="br-lot">${opcjeLotow}</select>
            
            <label>Wybierz Bramkę:</label>
            <select id="br-id">${opcjeBramek}</select>
            <p id="modal-error" style="color:red; font-weight:bold; margin: 10px 0;"></p>
            <button onclick="apiBramka()">Przypisz Bramkę</button>
            <p style="font-size:0.8em; color:gray;">System sprawdzi dostępność (okno 45min).</p>
        `;
    }
    // 3. Planowanie Lotu (Zostawiamy wpisywanie ręczne, bo to NOWY lot)
    else if (typ === 'modalDodajLot') {
        html = `
            <input type="text" id="l-nr" placeholder="Numer Lotu (np. LO999)">
            <input type="text" id="l-kier" placeholder="Kierunek (np. Berlin)">
            <label>Data wylotu:</label>
            <input type="datetime-local" id="l-data">
            <p id="modal-error" style="color:red; font-weight:bold; margin: 10px 0;"></p>
            <button onclick="apiDodajLot()">Zaplanuj Lot</button>
        `;
    }
    // Pozostałe (bez zmian, tylko wklejam dla kompletności funkcji)
    else if (typ === 'modalOdprawa') {
        html = `<input type="number" id="o-id" placeholder="Podaj ID Biletu">
        <p id="modal-error" style="color:red; font-weight:bold; margin: 10px 0;"></p>
        <button onclick="apiOdprawa()">Odpraw Pasażera</button>`;
    }
    else if (typ === 'modalBagaz') {
        html = `
            <input type="number" id="b-id" placeholder="ID Biletu">
            <input type="number" id="b-waga" placeholder="Waga (kg)">
            <select id="b-status">
                <option>Sprawdzony</option>
                <option>Odrzucony</option>
            </select>
            
            <input type="text" id="b-uwagi" placeholder="Uwagi do kontroli (opcjonalne)">
            <p id="modal-error" style="color:red; font-weight:bold; margin: 10px 0;"></p>
            <button onclick="apiBagaz()">Dodaj Bagaż</button>
        `;
    }
    else if (typ === 'modalBaza') {
        html = `
            <p style="text-align: center; margin-bottom: 15px;">Wybierz tabelę do podglądu:</p>
            
            <div style="display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-bottom: 20px;">
                <button onclick="pokazTabele('uzytkownicy')" style="background-color: #2c3e50;">Użytkownicy</button>
                <button onclick="pokazTabele('loty')" style="background-color: #2c3e50;">Loty</button>
                <button onclick="pokazTabele('bilety')" style="background-color: #2c3e50;">Bilety</button>
                <button onclick="pokazTabele('pasazerowie')" style="background-color: #2c3e50;">Pasażerowie</button>
                <button onclick="pokazTabele('bagaze')" style="background-color: #2c3e50;">Bagaże</button>
                <button onclick="pokazTabele('operacje_log')" style="background-color: #2c3e50;">Logi</button>
            </div>
            
            <div id="tabela-wynik" style="overflow-x:auto; border-top: 1px solid #ccc; padding-top: 10px;">
                <p style="text-align:center; color:gray;">Kliknij przycisk powyżej, aby załadować dane.</p>
            </div>
        `;
    }

    body.innerHTML = html;
}

function zamknijModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
}

// --- FUNKCJE API (Wysyłanie danych) ---

async function apiSprzedaz() {
    const data = {
        imie: document.getElementById('s-imie').value,
        nazwisko: document.getElementById('s-nazw').value,
        dok: document.getElementById('s-dok').value,
        email: document.getElementById('s-email').value,
        id_lotu: document.getElementById('s-lot').value,
        cena: document.getElementById('s-cena').value,
        klasa: document.getElementById('s-klasa').value,
        id_uzytkownika: currentUser.id_uzytkownika
    };
    wyslijRequest('/sprzedaz', data);
}

async function apiOdprawa() {
    const data = {
        id_biletu: document.getElementById('o-id').value,
        id_uzytkownika: currentUser.id_uzytkownika
    };
    wyslijRequest('/odprawa', data);
}

async function apiBagaz() {
    const data = {
        id_biletu: document.getElementById('b-id').value,
        waga: document.getElementById('b-waga').value,
        status: document.getElementById('b-status').value,
        uwagi: document.getElementById('b-uwagi').value,
        id_uzytkownika: currentUser.id_uzytkownika
    };
    wyslijRequest('/bagaz', data);
}

async function apiDodajLot() {
    const data = {
        numer: document.getElementById('l-nr').value,
        kierunek: document.getElementById('l-kier').value,
        data: document.getElementById('l-data').value,
        id_uzytkownika: currentUser.id_uzytkownika
    };
    wyslijRequest('/dodaj_lot', data);
}

async function apiBramka() {
    const data = {
        numer_lotu: document.getElementById('br-lot').value,
        id_bramki: document.getElementById('br-id').value,
        id_uzytkownika: currentUser.id_uzytkownika
    };
    wyslijRequest('/bramka', data);
}

async function wyslijRequest(endpoint, body) {
    const errorBox = document.getElementById('modal-error');
    if (errorBox) errorBox.innerText = '';

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body)
        });
        const json = await res.json();

        if (json.error || !res.ok) {
            if (errorBox) {
                errorBox.innerText = json.error || 'Wystąpił nieznany błąd!';
            } else {
                alert(json.error); // Zapasowo, gdyby nie było pola
            }
        } else {
            let msg = json.message;
            if (json.newId) msg += `\n\nNOWE ID: ${json.newId}`;
            alert(msg);
            zamknijModal();
            
            // Jeśli dodaliśmy lot lub bramkę, odśwież widoki w tle
            if(endpoint === '/dodaj_lot' || endpoint === '/bramka') pobierzLotyPubliczne();
        }
    } catch(e) {
        if (errorBox) errorBox.innerText = "Błąd połączenia z serwerem!";
        console.error(e);
    }
}

// --- PODGLĄD TABELI (Dla Kierownika) ---
async function pokazTabele(nazwa) {
    const res = await fetch(`${API_URL}/tabela/${nazwa}`);
    const data = await res.json();
    
    if(data.length === 0) {
        document.getElementById('tabela-wynik').innerHTML = 'Pusta tabela';
        return;
    }

    // Budowanie HTML tabeli
    let html = '<table border="1" style="width:100%; border-collapse:collapse; font-size:12px;"><thead><tr>';
    Object.keys(data[0]).forEach(k => html += `<th style="background:#eee; padding:5px;">${k}</th>`);
    html += '</tr></thead><tbody>';
    
    data.forEach(row => {
        html += '<tr>';
        Object.values(row).forEach(val => html += `<td style="padding:5px;">${val}</td>`);
        html += '</tr>';
    });
    html += '</tbody></table>';
    
    document.getElementById('tabela-wynik').innerHTML = html;
}

// --- STRONA GŁÓWNA ---
async function pobierzLotyPubliczne() {
    const res = await fetch(`${API_URL}/loty`);
    const loty = await res.json();
    const lista = document.getElementById('lista-lotow-home');
    if(!lista) return;
    
    lista.innerHTML = loty.map(l => `
        <div style="background:white; padding:10px; margin-bottom:5px; border-radius:4px; border-left: 5px solid #003366;">
            <strong>${l.numer_lotu}</strong> do: <strong>${l.kierunek_docelowy}</strong> | 
            Data: ${new Date(l.data_wylotu).toLocaleString()} | 
            Status: ${l.status_lotu} | Bramka: ${l.numer_bramki || '-'}
        </div>
    `).join('');
}

// Start
pobierzLotyPubliczne();