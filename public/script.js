const map = L.map('map').setView([41.1579, -8.6291], 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

let vehicleLayer = L.layerGroup().addTo(map);
let stopLayer = L.layerGroup().addTo(map);

const lineSelect = document.getElementById('lineSelect');

// Φόρτωσε γραμμές
fetch('/lines')
  .then(res => res.json())
  .then(lines => {
    lines.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l.route_id;
      opt.text = `${l.route_short_name} - ${l.route_long_name}`;
      lineSelect.add(opt);
    });
    loadStops(lineSelect.value);
  });

// Αλλαγή γραμμής
lineSelect.addEventListener('change', () => loadStops(lineSelect.value));

function loadStops(lineId){
  stopLayer.clearLayers();
  fetch(`/stops/${lineId}`)
    .then(res => res.json())
    .then(stops => {
      stops.forEach(stop => {
        if(stop.stop_lat && stop.stop_lon){
          L.circleMarker([parseFloat(stop.stop_lat), parseFloat(stop.stop_lon)], {radius:4,color:'blue'})
            .bindPopup(stop.stop_name)
            .addTo(stopLayer);
        }
      });
    });
}

// Live vehicles
async function loadVehicles(){
  try {
    const res = await fetch('/vehicles');
    const vehicles = await res.json();
    vehicleLayer.clearLayers();
    vehicles.forEach(v=>{
      if(v.location && v.location.coordinates){
        const [lon,lat] = v.location.coordinates;
        L.marker([lat,lon],{title:`Bus ${v.id} - Route ${v.route}`})
          .bindPopup(`Bus ${v.id}<br>Route: ${v.route}`)
          .addTo(vehicleLayer);
      }
    });
  } catch(e){ console.error(e); }
}

loadVehicles();
setInterval(loadVehicles,20000);
