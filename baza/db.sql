-- projekt BD

DROP DATABASE IF EXISTS lotnisko;
CREATE DATABASE lotnisko;
USE lotnisko;

CREATE TABLE uzytkownicy (
	id_uzytkownika INT AUTO_INCREMENT PRIMARY KEY,
    login VARCHAR(50) NOT NULL UNIQUE,
    haslo VARCHAR(255) NOT NULL,
    rola ENUM('Kierownik', 'Agent') NOT NULL,
    imie VARCHAR(50),
    nazwisko VARCHAR(50)
);

CREATE TABLE bramki (
	id_bramki INT AUTO_INCREMENT PRIMARY KEY,
    numer_bramki VARCHAR(10) NOT NULL UNIQUE,
    strefa VARCHAR(10)
);

CREATE TABLE loty (
	id_lotu INT AUTO_INCREMENT PRIMARY KEY,
    numer_lotu VARCHAR(20) NOT NULL UNIQUE,
    kierunek_docelowy VARCHAR(100) NOT NULL,
    data_wylotu DATETIME NOT NULL,
    status_lotu ENUM('Planowany', 'Odprawa', 'Odlot', 'Opozniony') DEFAULT 'Planowany',
    id_bramki INT,
    FOREIGN KEY (id_bramki) REFERENCES bramki(id_bramki)
);

CREATE TABLE pasazerowie (
    id_pasazera INT AUTO_INCREMENT PRIMARY KEY,
    imie VARCHAR(50) NOT NULL,
    nazwisko VARCHAR(50) NOT NULL,
    numer_dokumentu VARCHAR(20) NOT NULL UNIQUE, 
    email VARCHAR(100)
);

CREATE TABLE bilety (
    id_biletu INT AUTO_INCREMENT PRIMARY KEY,
    id_pasazera INT NOT NULL,
    id_lotu INT NOT NULL,
    cena DECIMAL(10, 2) NOT NULL,
    klasa ENUM('Ekonomiczna', 'Biznes') DEFAULT 'Ekonomiczna',
    status_odprawy BOOLEAN DEFAULT FALSE, -- Czy odprawiony (F05)
    data_zakupu DATETIME DEFAULT NOW(),
    FOREIGN KEY (id_pasazera) REFERENCES pasazerowie(id_pasazera),
    FOREIGN KEY (id_lotu) REFERENCES loty(id_lotu)
);

CREATE TABLE bagaze (
    id_bagazu INT AUTO_INCREMENT PRIMARY KEY,
    id_biletu INT NOT NULL,
    waga DECIMAL(5, 2) NOT NULL,
    status_kontroli ENUM('Oczekuje', 'Sprawdzony', 'Odrzucony') DEFAULT 'Oczekuje',
    uwagi_kontroli TEXT,
    FOREIGN KEY (id_biletu) REFERENCES bilety(id_biletu)
);

CREATE TABLE operacje_log (
    id_logu INT AUTO_INCREMENT PRIMARY KEY,
    id_uzytkownika INT,
    opis_operacji TEXT,
    data_operacji DATETIME DEFAULT NOW(),
    FOREIGN KEY (id_uzytkownika) REFERENCES uzytkownicy(id_uzytkownika)
);



-- uzupelnienie danymi

INSERT INTO uzytkownicy (login, haslo, rola, imie, nazwisko) VALUES 
('admin', 'admin123', 'Kierownik', 'Jan', 'Nowak'),
('agent01', 'agent123', 'Agent', 'Anna', 'Kowalska');


INSERT INTO bramki (numer_bramki, strefa) VALUES 
('G01', 'A'), ('G02', 'A'), ('G03', 'B');


INSERT INTO loty (numer_lotu, kierunek_docelowy, data_wylotu, status_lotu, id_bramki) VALUES 
('LO123', 'Londyn', '2023-12-24 14:00:00', 'Planowany', 1),
('FR456', 'Paryż', '2023-12-24 16:30:00', 'Planowany', 2);


INSERT INTO pasazerowie (imie, nazwisko, numer_dokumentu, email) VALUES 
('Robert', 'Lewandowski', 'AB123456', 'rl9@gol.pl'),
('Wojciech', 'Szczęsny', 'CD987654', 'wojtek@bramka.pl'),
('Iga', 'Świątek', 'XY555555', 'iga@tenis.pl');


INSERT INTO bilety (id_pasazera, id_lotu, cena, klasa) VALUES 
(1, 1, 250.00, 'Biznes'), -- Lewandowski leci do Londynu
(2, 1, 150.00, 'Ekonomiczna'), -- Szczęsny też
(3, 2, 300.00, 'Biznes'); -- Iga leci do Paryża


INSERT INTO bagaze (id_biletu, waga, status_kontroli) VALUES 
(1, 20.5, 'Oczekuje'),
(2, 15.0, 'Oczekuje'),
(3, 12.0, 'Sprawdzony');


-- wyswietlenie 

SELECT * FROM uzytkownicy;
SELECT * FROM bramki;
SELECT * FROM loty;
SELECT * FROM pasazerowie;
SELECT * FROM bilety;
SELECT * FROM bagaze;
SELECT * FROM operacje_log;


-- testy
-- test A
SELECT * FROM bagaze WHERE id_bagazu=1;
UPDATE bagaze SET status_kontroli = 'Sprawdzony' WHERE id_bagazu=1;
INSERT INTO operacje_log (id_uzytkownika, opis_operacji) 
	VALUES (2, 'Kontrola bagazu ID 1 zakonczona sukcesem');
SELECT * FROM bagaze WHERE id_bagazu=1;

-- test B
SELECT p.imie, p.nazwisko, l.numer_lotu, b.status_odprawy, bg.status_kontroli
FROM bilety b
JOIN pasazerowie p ON b.id_pasazera = p.id_pasazera
JOIN loty l ON b.id_lotu = l.id_lotu
LEFT JOIN bagaze bg ON b.id_biletu = bg.id_biletu
WHERE p.nazwisko = 'Lewandowski';
UPDATE bilety SET status_odprawy = TRUE WHERE id_biletu = 1;

-- test C
SELECT * FROM loty;
UPDATE loty SET id_bramki=3 WHERE numer_lotu='L0123';
SELECT l.numer_lotu, l.kierunek_docelowy, br.numer_bramki
FROM loty l
JOIN bramki br ON l.id_bramki=br.id_bramki
WHERE l.numer_lotu='L0123';
SELECT * FROM loty;


SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE bagaze;
TRUNCATE TABLE bilety;
TRUNCATE TABLE pasazerowie;
SET FOREIGN_KEY_CHECKS = 1;