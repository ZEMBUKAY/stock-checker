'use strict';
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');

const apiRoutes = require('./routes/api.js');
const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner');

const app = express();

// --- SEGURIDAD (Requisito FCC) ---
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
    }
  }
}));
// Ocultar información del servidor
app.use(helmet.hidePoweredBy({ setTo: 'PHP 4.2.0' })); 

app.use('/public', express.static(process.cwd() + '/public'));
app.use(cors({ origin: '*' })); // Permitir que FCC pruebe tu app

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// --- CONEXIÓN A BASE DE DATOS ---
// Si no hay DB en .env, avisamos en consola pero no fallamos inmediatamente para evitar crash al inicio
if(process.env.DB) {
    mongoose.connect(process.env.DB, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('✅ Base de datos conectada'))
    .catch(e => console.log('❌ Error conectando a DB:', e));
} else {
    console.log('⚠️ No se ha definido la variable DB en el archivo .env');
}

// Rutas
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  });

fccTestingRoutes(app);
apiRoutes(app);

// 404 Not Found
app.use(function(req, res, next) {
  res.status(404).type('text').send('Not Found');
});

// Iniciar Servidor
const port = process.env.PORT || 3000;
app.listen(port, function () {
  console.log("🚀 Servidor escuchando en puerto " + port);
  if(process.env.NODE_ENV==='test') {
    console.log('Ejecutando pruebas...');
    setTimeout(function () {
      try {
        runner.run();
      } catch(e) {
        console.log('Error en pruebas:');
        console.error(e);
      }
    }, 3500);
  }
});

module.exports = app;