const form = document.querySelector('#booking-form');
const fields = form.elements;
const message = document.querySelector('#booking-message');
const map = document.querySelector('#map-link');
const routePanel = document.querySelector('#route-panel');
const routeStatus = document.querySelector('#route-status');
const routeMap = document.querySelector('#route-map');
const demoTrip = document.querySelector('#example-trip');
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const makes = 'Acura Audi BMW Buick Cadillac Chevrolet Chrysler Dodge Ford Genesis GMC Honda Hyundai Infiniti Jeep Kia Lexus Lincoln Mazda Mercedes-Benz MINI Mitsubishi Nissan Polestar Porsche Ram Rivian Subaru Tesla Toyota Volkswagen Volvo'.split(' ');
let googleMaps = false;
let routeTimer;
let routeVersion = 0;
let modelTimer;
let modelVersion = 0;

async function requestJson(url, data) {
  const response = await fetch(url,data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : undefined);
  if (!response.ok) throw Error('Service unavailable.');
  return response.json();
}
function options(id, values) {
  const list = document.getElementById(id);
  list.replaceChildren(...[...new Set(values)].map(value => {
    const option = document.createElement('option');
    option.value = value;
    return option;
  }));
}
options('vehicle-makes',makes);
const modelOptions = new Map();
function updateModels() {
  clearTimeout(modelTimer);
  const version = ++modelVersion;
  options('vehicle-models',[]);
  if (!fields.make.value.trim() || !fields.year.value || !fields.year.validity.valid) return;
  const make = encodeURIComponent(fields.make.value.trim());
  const year = fields.year.value;
  const path = 'https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/' + make + '/modelyear/' + year + '?format=json';
  modelTimer = setTimeout(async () => {
    try {
      if (!modelOptions.has(path)) {
        const result = await requestJson(path);
        modelOptions.set(path,(result.Results || []).map(item=>item.Model_Name).filter(Boolean));
      }
      if (version === modelVersion) options('vehicle-models',modelOptions.get(path));
    } catch { /* Manual vehicle entry stays available. */ }
  },400);
}
fields.year.max = new Date().getFullYear() + 2;
fields.make.addEventListener('input',updateModels);
fields.year.addEventListener('input',updateModels);

function updateMap() {
  const origin = fields.origin.value.trim();
  const destination = fields.destination.value.trim();
  const query = new URLSearchParams({api:'1',travelmode:'driving',origin,destination});
  map.href = 'https://www.google.com/maps/dir/?' + query;
  routePanel.hidden = !origin || !destination;
  routeMap.hidden = true;
  routeMap.removeAttribute('src');
  clearTimeout(routeTimer);
  const version = ++routeVersion;
  if (routePanel.hidden) return;
  const example = demoTrip && origin === demoTrip.dataset.origin && destination === demoTrip.dataset.destination;
  routeStatus.textContent = example ? 'Example initial quote: ' + money.format(demoTrip.dataset.price) + '. Final pricing follows route and vehicle review.' : 'Open Google Maps for the full driving route. We’ll confirm pricing after reviewing your trip.';
  if (!googleMaps) return;
  routeStatus.textContent = 'Checking the route…';
  routeTimer = setTimeout(async () => {
    try {
      const result = await requestJson('/api/google/route',{origin,destination});
      if (version !== routeVersion) return;
      routeStatus.textContent = result.price == null ? 'We’ll confirm pricing after reviewing your trip.' : 'Initial quote: ' + money.format(result.price) + '. Final pricing follows route and vehicle review.';
      if (result.map) {
        routeMap.src = result.map;
        routeMap.hidden = false;
      }
    } catch {
      if (version === routeVersion) routeStatus.textContent = 'Open Google Maps for directions. We’ll confirm pricing after reviewing your trip.';
    }
  },800);
}
for (const name of ['origin','destination']) {
  const field = fields[name];
  let autocompleteTimer;
  field.addEventListener('input',() => {
    updateMap();
    clearTimeout(autocompleteTimer);
    const input = field.value.trim();
    if (!googleMaps || input.length < 4 || Array.from(document.getElementById(name+'-addresses').options).some(option=>option.value===input)) return;
    autocompleteTimer = setTimeout(async () => {
      try {
        const {suggestions} = await requestJson('/api/google/addresses',{input});
        if (field.value.trim() === input) options(name+'-addresses',suggestions);
      } catch { /* Manual address entry stays available. */ }
    },550);
  });
}
demoTrip?.addEventListener('click', () => {
  fields.origin.value = demoTrip.dataset.origin;
  fields.destination.value = demoTrip.dataset.destination;
  fields.year.value = '2023';
  fields.make.value = 'Honda';
  fields.model.value = 'Accord';
  updateModels();
  updateMap();
});

async function connectGoogle() {
  try {
    const config = await requestJson('/api/google/config');
    googleMaps = config.maps;
    if (googleMaps && fields.origin.value && fields.destination.value) updateMap();
    if (!config.reviews) return;
    const {reviews,googleMapsUri,rating,userRatingCount} = await requestJson('/api/google/reviews');
    const section = document.querySelector('#google-reviews');
    section.replaceChildren();
    const heading = document.createElement('p');
    heading.textContent = rating ? rating + ' out of 5 on Google Maps from ' + userRatingCount + ' ratings' : 'Google Maps reviews';
    section.append(heading);
    for (const review of reviews || []) {
      const item = document.createElement('article');
      const author = document.createElement(review.authorAttribution?.uri ? 'a' : 'strong');
      author.textContent = review.authorAttribution?.displayName || 'Google reviewer';
      if (author.tagName === 'A') { author.href = review.authorAttribution.uri; author.rel = 'noopener'; }
      const text = document.createElement('p');
      text.textContent = review.rating + ' out of 5' + (review.text?.text ? ' · ' + review.text.text : '');
      item.append(author,text);
      section.append(item);
    }
    if (googleMapsUri) {
      const link = document.createElement('a');
      link.href = googleMapsUri;
      link.textContent = 'View reviews on Google Maps';
      section.append(link);
    }
  } catch { /* Reviews remain unavailable until Google responds. */ }
}
if (!demoTrip) connectGoogle();

const date = new Date().toLocaleDateString('en-CA');
fields.first.min = fields.last.min = date;
fields.first.addEventListener('change', () => { fields.last.min = fields.first.value || date; });
document.querySelector('#availability').textContent = 'Pickup timing is confirmed after review.';
form.addEventListener('submit', event => {
  event.preventDefault();
  message.textContent = 'Trip preview: ' + fields.origin.value.trim() + ' to ' + fields.destination.value.trim() +
    ' for a ' + fields.year.value + ' ' + fields.make.value.trim() +
    ' ' + fields.model.value.trim() + '. Earliest pickup: ' + fields.first.value + '. Vehicle needed: ' +
    fields.last.value + '.';
  message.focus();
});
