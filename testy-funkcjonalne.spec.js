const { test, expect, chromium } = require('@playwright/test');

// Ustawienia globalne dla wszystkich testów w tym pliku
test.use({
  headless: false, // Otwórz przeglądarkę (żebyśmy widzieli)
  launchOptions: {
    slowMo: 1500, // ZWOLNIJ KAŻDĄ AKCJĘ O 1.5 SEKUNDY
  },
  viewport: { width: 1280, height: 720 }
});

test.describe('Scenariusze Użytkownika (E2E)', () => {

  test('SCENARIUSZ 1: Ścieżka Kierownika (Logowanie -> Podgląd Bazy -> Wylogowanie)', async ({ page }) => {
    // 1. Wejście na stronę
    await page.goto('http://localhost:3000');
    await page.waitForTimeout(1000); // Czekamy chwilę na start

    // 2. Logowanie
    await page.click('text=Zaloguj się');
    await page.fill('#login-input', 'admin');
    await page.fill('#pass-input', 'admin123'); 
    await page.click('button:has-text("Wejdź")');

    // 3. Weryfikacja Panelu
    const title = page.locator('#dashboard-title');
    await expect(title).toContainText('Kierownik');
    await page.waitForTimeout(1000); 

    // 4. Otwarcie Podglądu Bazy (Najważniejsza funkcja Kierownika)
    await page.click('div.action-card:has-text("PODGLĄD BAZY DANYCH")');
    await page.waitForTimeout(1000);
    
    // 5. Kliknięcie w "Pasażerowie" żeby pobrać dane
    await page.click('button:has-text("Pasażerowie")');
    await page.waitForTimeout(2000); 

    // 6. Zamknięcie i Wylogowanie
    await page.click('.close-btn');
    await page.click('text=Wyloguj');
    await expect(page.locator('#section-home')).toBeVisible();
  });

  test('SCENARIUSZ 2: Ścieżka Agenta (Sprzedaż Biletu)', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // 1. Logowanie jako Agent
    await page.click('text=Zaloguj się');
    await page.fill('#login-input', 'agent01');
    await page.fill('#pass-input', 'agent123');
    await page.click('button:has-text("Wejdź")');

    // 2. Otwarcie okna Sprzedaży
    await page.click('div.action-card:has-text("Sprzedaż Biletu")');
    
    // 3. Wypełnianie formularza (Playwright wybierze opcje z listy!)
    await page.fill('#s-imie', 'Adam');
    await page.fill('#s-nazw', 'Małysz');
    await page.fill('#s-dok', 'PESEL102030'); // Unikalny PESEL
    await page.fill('#s-email', 'narty@wisla.pl');
    
    // Wybór lotu (Select) - wybieramy pierwszą opcję z listy (index 0)
    await page.selectOption('#s-lot', { index: 0 }); 
    
    await page.fill('#s-cena', '500');
    await page.selectOption('#s-klasa', 'Biznes');

    await page.waitForTimeout(1000); // Chwila napięcia przed kliknięciem

    // 4. Zatwierdzenie - Musimy obsłużyć Alert (okienko wyskakujące w przeglądarce)
    page.on('dialog', async dialog => {
        console.log(`Komunikat systemu: ${dialog.message()}`);
        await dialog.dismiss(); // Klikamy OK w alercie
    });

    await page.click('button:has-text("Sprzedaj Bilet")');
    
    await page.waitForTimeout(2000); // Czas na przeczytanie komunikatu (choć alert znika szybko, pauza zatrzyma ekran)
    
    // 5. Koniec
    await page.click('text=Wyloguj');
  });

  test('SCENARIUSZ 3: Próba włamania (Błędne hasło)', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.click('text=Zaloguj się');
    
    await page.fill('#login-input', 'haker');
    await page.fill('#pass-input', '12345');
    await page.click('button:has-text("Wejdź")');

    // Sprawdzamy czy pojawił się komunikat błędu
    const errorMsg = page.locator('#login-error');
    await expect(errorMsg).toContainText('Błędne dane');
    await page.waitForTimeout(2000); 
  });

});