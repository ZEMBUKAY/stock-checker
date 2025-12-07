'use strict';

const StockModel = require('../models/Stock');
const fetch = require('node-fetch');
const crypto = require('crypto');

module.exports = function (app) {

  // 1. Función para obtener precio de la API externa
  async function getStockPrice(stock) {
    const url = `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${stock}/quote`;
    try {
      const response = await fetch(url);
      const data = await response.json();
      return data;
    } catch (err) {
      console.error("Error fetching stock:", err);
      return null;
    }
  }

  // 2. Función para anonimizar la IP (Hashear)
  function hashIP(ip) {
    return crypto.createHash('sha256').update(ip).digest('hex');
  }

  app.route('/api/stock-prices')
    .get(async function (req, res){
      const { stock, like } = req.query;
      // Usamos una IP genérica si req.ip falla (común en localhost)
      const ip = hashIP(req.ip || '127.0.0.1'); 

      // Normalizar entrada: ¿Es una acción o son dos?
      const stockSymbols = Array.isArray(stock) ? stock : [stock];
      const stockData = [];

      for (let symbol of stockSymbols) {
        // A. Obtener datos de la API
        const apiData = await getStockPrice(symbol);
        
        if (!apiData || apiData === 'Unknown symbol' || !apiData.symbol) {
             return res.json({ error: 'stock not found', stock: symbol });
        }

        // B. Buscar/Crear en Base de Datos
        let stockDb = await StockModel.findOne({ symbol: apiData.symbol });
        if (!stockDb) {
          stockDb = new StockModel({ symbol: apiData.symbol });
        }

        // C. Gestionar el Like
        if (like === 'true') {
          if (!stockDb.likes.includes(ip)) {
            stockDb.likes.push(ip);
            await stockDb.save();
          }
        }
        
        // D. Guardar resultado temporal
        stockData.push({
          stock: apiData.symbol,
          price: apiData.latestPrice,
          likes: stockDb.likes.length
        });
      }

      // 3. RESPUESTA FINAL
      
      // Caso 1: Una sola acción
      if (stockData.length === 1) {
        res.json({ stockData: stockData[0] });
      } 
      // Caso 2: Dos acciones (Calcular rel_likes)
      else if (stockData.length === 2) {
        const stock1 = stockData[0];
        const stock2 = stockData[1];
        res.json({
          stockData: [
            {
              stock: stock1.stock,
              price: stock1.price,
              rel_likes: stock1.likes - stock2.likes
            },
            {
              stock: stock2.stock,
              price: stock2.price,
              rel_likes: stock2.likes - stock1.likes
            }
          ]
        });
      } else {
        res.json({ error: 'Invalid input' });
      }
    });
};