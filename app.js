const form = document.querySelector('#booking-form');
const fields = form.elements;
const message = document.querySelector('#booking-message');
const map = document.querySelector('#map-link');
function updateMap() {
  const query = new URLSearchParams({api:'1', travelmode:'driving'});
  if (fields.origin.value.trim()) query.set('origin',fields.origin.value.trim());
  if (fields.destination.value.trim()) query.set('destination',fields.destination.value.trim());
  map.href = 'https://www.google.com/maps/dir/?' + query;
}
form.addEventListener('input', updateMap);
fields.year.max = new Date().getFullYear() + 2;

const date = new Date().toLocaleDateString('en-CA');
fields.first.min = fields.last.min = date;
fields.first.addEventListener('change', () => { fields.last.min = fields.first.value || date; });
document.querySelector('#availability').textContent = 'Choose an example pickup window.';
form.addEventListener('submit', event => {
  event.preventDefault();
  message.textContent = 'Example trip: ' + fields.origin.value.trim() + ' to ' + fields.destination.value.trim() +
    ', ' + fields.miles.value + ' miles, for a ' + fields.year.value + ' ' + fields.make.value.trim() +
    ' ' + fields.model.value.trim() + '. Your pickup window is ' + fields.first.value + ' to ' +
    fields.last.value + '. A live request would now go to the owner for review.';
  message.focus();
});
