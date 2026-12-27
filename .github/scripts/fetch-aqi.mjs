// Hourly current-AQI fetch for aqitracker.com.
// Reads the city list the build publishes (aqi-cities.json), asks the World Air
// Quality Index Project for the nearest station to each city centre, and writes
// aqi-current.json. A city that fails keeps its previous reading; a reading that
// is not a number is never written. No token is printed and none is stored here.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const TOKEN = process.env.WAQI_TOKEN;
const OUT = 'aqi-current.json';
const SOURCE = 'World Air Quality Index Project (WAQI), station readings';
const SOURCE_URL = 'https://aqicn.org/';

if (!TOKEN) {
  console.error('WAQI_TOKEN is not set: nothing fetched, aqi-current.json left as it is.');
  process.exit(0);
}

const cities = JSON.parse(readFileSync('aqi-cities.json', 'utf8'));
let prev = { cities: {} };
if (existsSync(OUT)) {
  try { prev = JSON.parse(readFileSync(OUT, 'utf8')); } catch (e) { console.error('previous file unreadable, starting fresh'); }
}

const out = { generated_at: new Date().toISOString(), source: SOURCE, source_url: SOURCE_URL, cities: {} };

for (const c of cities) {
  const url = `https://api.waqi.info/feed/geo:${c.lat};${c.lon}/?token=${TOKEN}`;
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    const j = await res.json();
    const d = j && j.data;
    if (j.status === 'ok' && d && typeof d.aqi === 'number' && d.aqi >= 0) {
      const epoch = d.time && typeof d.time.v === 'number' ? d.time.v : null;
      out.cities[c.slug] = {
        name: c.name,
        aqi: d.aqi,
        station: (d.city && d.city.name) || null,
        observed_at: epoch ? new Date(epoch * 1000).toISOString() : null,
        pm25: d.iaqi && d.iaqi.pm25 && typeof d.iaqi.pm25.v === 'number' ? d.iaqi.pm25.v : null
      };
      console.log(`${c.slug}: ${d.aqi} at ${out.cities[c.slug].station}`);
    } else {
      if (prev.cities && prev.cities[c.slug]) out.cities[c.slug] = prev.cities[c.slug];
      console.log(`${c.slug}: no usable reading (${(j && j.status) || 'no data'})${prev.cities && prev.cities[c.slug] ? ', kept the previous one' : ''}`);
    }
  } catch (e) {
    if (prev.cities && prev.cities[c.slug]) out.cities[c.slug] = prev.cities[c.slug];
    console.log(`${c.slug}: request failed, ${prev.cities && prev.cities[c.slug] ? 'kept the previous reading' : 'nothing to keep'}`);
  }
  await new Promise((r) => setTimeout(r, 400));
}

if (!Object.keys(out.cities).length) {
  console.error('no readings at all: aqi-current.json not written, the site keeps the last good file.');
  process.exit(0);
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('wrote', OUT, Object.keys(out.cities).length, 'cities');
