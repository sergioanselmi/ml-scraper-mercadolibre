const { chromium } = require('playwright');
const XLSX = require('xlsx');

async function buscarBicicletasElectricas() {
  const browser = await chromium.launch({ 
    headless: false,  // Navegador visible
    slowMo: 500,      // Ralentiza las acciones para mejor visualización
    devtools: false   // Puedes cambiar a true para abrir DevTools
  });
  
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  });
  
  const page = await context.newPage();
  
  // Aumentar timeout global a 60 segundos
  page.setDefaultTimeout(60000);
  
  try {
    console.log('🚀 Navegando a MercadoLibre...');
    // Usar 'domcontentloaded' es más rápido y confiable que 'networkidle'
    await page.goto('https://www.mercadolibre.com.ar/', { 
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    // Esperar a que aparezca el buscador
    await page.waitForSelector('input[name="as_word"]', { timeout: 60000 });
    await page.waitForTimeout(2000); // Pausa adicional para estabilidad
    
    console.log('🔍 Buscando bicicletas eléctricas...');
    const searchBox = await page.locator('input[name="as_word"]').first();
    await searchBox.fill('bicicletas electricas');
    await searchBox.press('Enter');
    
    // Esperar a que se carguen los resultados
    console.log('⏳ Esperando resultados...');
    await page.waitForSelector('.ui-search-layout__item', { timeout: 60000 });
    await page.waitForTimeout(3000); // Tiempo adicional para que carguen todos los elementos
    
    console.log('📊 Extrayendo datos de productos...');
    
    const productos = await page.evaluate(() => {
      const items = [];
      const elements = document.querySelectorAll('.ui-search-layout__item');
      
      elements.forEach((el, index) => {
        if (index >= 20) return; // Limitar a 20 productos
        
        // Buscar título en diferentes selectores posibles
        const titleEl = el.querySelector('h2.poly-box, .poly-component__title, .ui-search-item__title');
        
        // Buscar precio - puede estar en diferentes formatos
        const priceEl = el.querySelector('.andes-money-amount__fraction, .poly-price__current .andes-money-amount__fraction');
        
        // Buscar link
        const linkEl = el.querySelector('a');
        
        // Buscar ubicación/envío
        const locationEl = el.querySelector('.poly-component__location, .ui-search-item__location, .ui-search-item__group__element--shipping');
        
        if (titleEl && priceEl) {
          const precioTexto = priceEl.textContent.trim().replace(/\./g, '');
          items.push({
            titulo: titleEl.textContent.trim(),
            precio: priceEl.textContent.trim(),
            precioNumerico: parseInt(precioTexto) || 0,
            link: linkEl ? linkEl.href : '',
            ubicacion: locationEl ? locationEl.textContent.trim() : 'N/A'
          });
        }
      });
      
      return items;
    });
    
    if (productos.length === 0) {
      console.log('⚠️  No se encontraron productos');
      return;
    }
    
    // Ordenar por precio (menor a mayor)
    productos.sort((a, b) => a.precioNumerico - b.precioNumerico);
    
    console.log(`\n✅ Se encontraron ${productos.length} productos`);
    console.log('\n🏆 MEJOR PRECIO:');
    console.log(`   Título: ${productos[0].titulo}`);
    console.log(`   Precio: $${productos[0].precio}`);
    console.log(`   Link: ${productos[0].link}`);
    
    // Crear Excel
    console.log('\n📁 Generando archivo Excel...');
    const datosExcel = productos.map((p, i) => ({
      'Ranking': i + 1,
      'Título': p.titulo,
      'Precio': `$${p.precio}`,
      'Precio Numérico': p.precioNumerico,
      'Ubicación': p.ubicacion,
      'Link': p.link,
      'Mejor Precio': i === 0 ? '⭐ SÍ' : 'No'
    }));
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(datosExcel);
    
    // Ajustar anchos de columna
    ws['!cols'] = [
      { wch: 10 },  // Ranking
      { wch: 50 },  // Título
      { wch: 15 },  // Precio
      { wch: 15 },  // Precio Numérico
      { wch: 30 },  // Ubicación
      { wch: 60 },  // Link
      { wch: 15 }   // Mejor Precio
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, 'Bicicletas Eléctricas');
    XLSX.writeFile(wb, 'bicicletas_electricas_mercadolibre.xlsx');
    
    console.log('✅ Archivo Excel generado: bicicletas_electricas_mercadolibre.xlsx');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await browser.close();
  }
}

// Ejecutar
buscarBicicletasElectricas();