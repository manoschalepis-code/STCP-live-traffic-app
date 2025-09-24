
const express = require('express');
const axios = require('axios');
const fs = require('fs');
const StreamZip = require('node-stream-zip');
const csv = require('csv-parser');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

// URLs GTFS + NGSI
const GTFS_URL = 'https://opendata.porto.digital/dataset/5275c986-592c-43f5-8f87-aabbd4e4f3a4/resource/415bf8d5-4c18-40b3-9516-9d9187185ef9/download/gtfs_stcp.zip';
const NGSI_URL = 'https://broker.fiware.urbanplatform.portodigital.pt/v2/entities?q=vehicleType==bus&limit=1000';

let routes = [];
let stops = [];
let trips = [];
let stop_times = [];

// Κατέβασμα GTFS
async function downloadGTFS() {
  const response = await axios({ url: GTFS_URL, method: 'GET', responseType: 'arraybuffer' });
  fs.writeFileSync('gtfs_stcp.zip', response.data);
}

// Ανάγνωση GTFS CSV
async function parseGTFS() {
  const zip = new StreamZip.async({ file: 'gtfs_stcp.zip' });

  // routes
  const routesData = await zip.entryData('routes.txt');
  routes = [];
  await new Promise(resolve => {
    const { Readable } = require('stream');
    const s = new Readable();
    s.push(routesData); s.push(null);
    s.pipe(csv()).on('data', data => routes.push(data)).on('end', resolve);
  });

  // stops
  const stopsData = await zip.entryData('stops.txt');
  stops = [];
  await new Promise(resolve => {
    const { Readable } = require('stream');
    const s = new Readable();
    s.push(stopsData); s.push(null);
    s.pipe(csv()).on('data', data => stops.push(data)).on('end', resolve);
  });

  // trips
  const tripsData = await zip.entryData('trips.txt');
  trips = [];
  await new Promise(resolve => {
    const { Readable } = require('stream');
    const s = new Readable();
    s.push(tripsData); s.push(null);
    s.pipe(csv()).on('data', data => trips.push(data)).on('end', resolve);
  });

  // stop_times
  const stopTimesData = await zip.entryData('stop_times.txt');
  stop_times = [];
  await new Promise(resolve => {
    const { Readable } = require('stream');
    const s = new Readable();
    s.push(stopTimesData); s.push(null);
    s.pipe(csv()).on('data', data => stop_times.push(data)).on('end', resolve);
  });

  await zip.close();
}

// Endpoints
app.get('/lines', (req, res) => res.json(routes));

// Επιστρέφει όλες τις στάσεις για μια γραμμή
app.get('/stops/:line_id', (req, res) => {
  const lineId = req.params.line_id;
  // βρες trips για τη γραμμή
  const lineTrips = trips.filter(t => t.route_id === lineId);
  const stopIds = new Set();
  lineTrips.forEach(trip => {
    stop_times.filter(st => st.trip_id === trip.trip_id).forEach(st => stopIds.add(st.stop_id));
  });
  const lineStops = stops.filter(s => stopIds.has(s.stop_id));
  res.json(lineStops);
});

// Live vehicles
app.get('/vehicles', async (req, res) => {
  try {
    const response = await axios.get(NGSI_URL, { headers: { 'Accept': 'application/json' } });
    res.json(response.data);
  } catch(err) {
    res.status(500).json({ error: 'NGSI feed unavailable' });
  }
});

// Εκκίνηση server
app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  await downloadGTFS();
  await parseGTFS();
  console.log('GTFS data loaded.');
});
