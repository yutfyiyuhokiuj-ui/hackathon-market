/* بيانات السوق: الأسعار بالجنيه المصري للكيلو.
   hist = سعر آخر ١٤ يوم، آخر قيمة هي سعر النهاردة قبل أي تحديث من البائع. */
(function () {
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function q(x) { return Math.round(x * 4) / 4; } // نص جنيه تقريبًا

  var DAYS = 14;

  var cats = [
    { id: 'veg', name: 'خضار' },
    { id: 'fruit', name: 'فاكهة' },
    { id: 'meat', name: 'لحوم' },
    { id: 'fish', name: 'أسماك' }
  ];

  // delta = فرق النهاردة عن أمس (نسبة) · vol = تقلب السعر اليومي
  var raw = [
    { id: 'tomato',   name: 'طماطم',     cat: 'veg',   price: 12.5,  delta: 0.04,  vol: 0.09 },
    { id: 'potato',   name: 'بطاطس',     cat: 'veg',   price: 14,    delta: -0.03, vol: 0.05 },
    { id: 'onion',    name: 'بصل',       cat: 'veg',   price: 11,    delta: 0.09,  vol: 0.07 },
    { id: 'cucumber', name: 'خيار',      cat: 'veg',   price: 16,    delta: -0.06, vol: 0.09 },
    { id: 'pepper',   name: 'فلفل',      cat: 'veg',   price: 22,    delta: 0,     vol: 0.08 },
    { id: 'okra',     name: 'بامية',     cat: 'veg',   price: 45,    delta: 0.05,  vol: 0.06 },

    { id: 'mango',    name: 'مانجو',     cat: 'fruit', price: 65,    delta: -0.04, vol: 0.05 },
    { id: 'dates',    name: 'بلح',       cat: 'fruit', price: 28,    delta: 0.07,  vol: 0.06 },
    { id: 'banana',   name: 'موز',       cat: 'fruit', price: 22,    delta: 0,     vol: 0.05 },
    { id: 'orange',   name: 'برتقال',    cat: 'fruit', price: 15,    delta: -0.03, vol: 0.06 },

    { id: 'beef',     name: 'لحم بقري',  cat: 'meat',  price: 380,   delta: 0.02,  vol: 0.02 },
    { id: 'chicken',  name: 'فراخ',      cat: 'meat',  price: 105,   delta: -0.05, vol: 0.04 },

    { id: 'bolti',    name: 'سمك بلطي',  cat: 'fish',  price: 85,    delta: 0.03,  vol: 0.05 },
    { id: 'bayad',    name: 'سمك بياض',  cat: 'fish',  price: 120,   delta: 0,     vol: 0.06 }
  ];

  // بائعين لكل صنف: الأول هو أرخص سعر، والباقي فرق بسيط فوقه
  var names = ['محل الأمانة', 'بقالة النيل', 'خضار الوفاء', 'سوق الخضار',
               'محل البركة', 'أسواق الجنوب', 'بقالة الصحابة', 'محل الريحان'];
  var deltas = [0.06, 0.12];

  var products = raw.map(function (p, i) {
    var rnd = mulberry32(7331 + i * 977);
    var hist = new Array(DAYS);
    hist[DAYS - 1] = p.price;
    hist[DAYS - 2] = q(p.price / (1 + p.delta));
    var cur = hist[DAYS - 2];
    for (var k = DAYS - 3; k >= 0; k--) {
      cur = cur / (1 + (rnd() * 2 - 1) * p.vol);
      hist[k] = q(cur);
    }
    var sellers = [{ name: names[i % names.length], delta: 0 }];
    deltas.forEach(function (d, j) {
      sellers.push({ name: names[(i + 3 + j * 2) % names.length], delta: d });
    });
    return { id: p.id, name: p.name, cat: p.cat, price: p.price, hist: hist, unit: 'كيلو', sellers: sellers };
  });

  /* محلات قريبة — بيانات تجريبية للعرض، الأرقام والعناوين مش حقيقية. */
  var shops = [
    {
      id: 'n1', name: 'محل الأمانة للخضار', kind: 'خضار وفاكهة', area: 'وسط البلد',
      address: 'شارع كورنيش النيل، جنب بنك مصر', phone: '0100 123 4567',
      lat: 24.0948, lng: 32.9008, open: '07:00', close: '22:00', icon: 'greens'
    },
    {
      id: 'n2', name: 'بقالة النيل', kind: 'بقالة', area: 'وسط البلد',
      address: 'كورنيش النيل، قدام مرسي الفلوكة', phone: '0111 234 5678',
      lat: 24.0880, lng: 32.8975, open: '08:00', close: '00:00', icon: 'grocery'
    },
    {
      id: 'n3', name: 'جزارة الحاج سيد', kind: 'لحوم', area: 'الصحابة',
      address: 'شارع أبطال التحرير، الصحابة', phone: '0122 345 6789',
      lat: 24.1050, lng: 32.9100, open: '09:00', close: '21:00', icon: 'meat'
    },
    {
      id: 'n4', name: 'سوق السمك', kind: 'أسماك', area: 'السيل الريفي',
      address: 'سوق الخضار، السيل الريفي', phone: '0100 234 5678',
      lat: 24.0720, lng: 32.9130, open: '06:00', close: '13:00', icon: 'fish'
    },
    {
      id: 'n5', name: 'صيدلية النور', kind: 'صيدلية', area: 'أسوان الجديدة',
      address: 'الحي الأول، أسوان الجديدة', phone: '0115 345 6789',
      lat: 24.0402, lng: 32.8790, open: '00:00', close: '00:00', icon: 'pharmacy'
    },
    {
      id: 'n6', name: 'مخبز الصحابة', kind: 'مخبز', area: 'الصحابة',
      address: 'شارع المدرسة، الصحابة', phone: '0128 456 7890',
      lat: 24.1075, lng: 32.9065, open: '05:00', close: '12:00', icon: 'bakery'
    },
    {
      id: 'n7', name: 'كافيه هيسا', kind: 'كافيه', area: 'جزيرة هيسا',
      address: 'كورنيش النيل الغربي، جزيرة هيسا', phone: '0122 567 8901',
      lat: 24.0950, lng: 32.8860, open: '17:00', close: '01:00', icon: 'cafe'
    },
    {
      id: 'n8', name: 'بقالة الحي الثاني', kind: 'بقالة', area: 'أسوان الجديدة',
      address: 'الحي الثاني، أسوان الجديدة', phone: '0111 678 9012',
      lat: 24.0370, lng: 32.8830, open: '10:00', close: '23:00', icon: 'grocery'
    }
  ];

  /* المناطق اللي الزائر يختار منها لو مفيش موقع */
  var areas = [
    { id: 'downtown', name: 'وسط البلد', lat: 24.0935, lng: 32.8995 },
    { id: 'sahaba', name: 'الصحابة', lat: 24.1050, lng: 32.9100 },
    { id: 'seel', name: 'السيل الريفي', lat: 24.0720, lng: 32.9130 },
    { id: 'newaswan', name: 'أسوان الجديدة', lat: 24.0402, lng: 32.8790 },
    { id: 'hesa', name: 'جزيرة هيسا', lat: 24.0950, lng: 32.8860 }
  ];

  window.MARKET = {
    products: products, cats: cats, days: DAYS,
    shops: shops, areas: areas, center: [24.0900, 32.8990]
  };
})();
