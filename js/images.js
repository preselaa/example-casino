// USE YOUR OWN PICTURES
// 1. Upload the picture into the img folder, using the name of the thing it replaces.
// 2. Add its path to this list, in quotes with a comma after it. Anything not listed keeps the built-in art.
//
//   'packs/signature.png'       a whole pack. Tall, about 700 x 1036
//   'cards/emberfox.jpg'   the picture on a card. About 600 x 700
//   'games/crash.jpg'      a game tile. Tall, about 600 x 800
//   'prizes/phone.png'     a rewards prize. Square, see-through background looks best
//   'card-back.png'        the back of every card. About 700 x 980
//   'logo.png'             your logo. Square
//
// Every name you can use is listed in img/README.md. PNG, JPG, WEBP, GIF and SVG all work.
window.IMAGES = [

];
{
  const map = Object.fromEntries(IMAGES.map(p => [p.replace(/^\/?(img\/)?/, '').replace(/\.\w+$/, '').toLowerCase(), 'img/' + p.replace(/^\/?(img\/)?/, '')]));
  // Returns your picture if you listed one, otherwise the built-in drawing.
  window.art = (key, drawing) => map[key] ? `<img class="own" src="${encodeURI(map[key])}" alt="" draggable="false">` : drawing;
  window.hasArt = key => !!map[key];
}
