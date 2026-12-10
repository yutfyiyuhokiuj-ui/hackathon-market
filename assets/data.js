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

  /* محلات قريبة — بيانات حقيقية من جوجل مابس (الاسم والإحداثيات والتليفون والمواعيد). */
  var shops = [
    {
      id: 'q1', name: 'سويقه السيل الجديده', kind: 'سوق خضار وفاكهة', area: 'السيل الجديد',
      address: 'السيل الجديد، قسم أسوان', phone: '',
      lat: 24.0842358, lng: 32.9094279, open: '00:00', close: '00:00', icon: 'greens', img: 'n1'
    },
    {
      id: 'q2', name: 'فكهانى ابو المجد', kind: 'فكهاني', area: 'وسط البلد',
      address: 'سعد زغلول، جنب فندق نوهان', phone: '01005228258',
      lat: 24.0984775, lng: 32.9018963, open: '09:00', close: '01:00', icon: 'greens', img: 'n1'
    },
    {
      id: 'q3', name: 'طيور ابودوح', kind: 'دواجن', area: 'السيل الجديد',
      address: 'السيل الجديد، شارع عبد المنعم رياض', phone: '01151401013',
      lat: 24.0845254, lng: 32.914623, open: '08:00', close: '21:00',
      fri: { open: '14:00', close: '22:00' }, icon: 'meat', img: 'n3'
    },
    {
      id: 'q4', name: 'مملكه الطيور', kind: 'دواجن', area: 'السيل الريفي',
      address: 'السيل الريفي، شارع خمسه', phone: '01159645211',
      lat: 24.0881615, lng: 32.9119729, open: '00:00', close: '00:00', icon: 'meat', img: 'n3'
    },
    {
      id: 'q5', name: 'مؤسسه القناويه للدواجن والفريشات', kind: 'دواجن', area: 'وسط البلد',
      address: 'عباس فريد، شياخة ثالثة', phone: '01157799775',
      lat: 24.0897501, lng: 32.896405, open: '09:00', close: '24:00',
      fri: { closed: true }, icon: 'meat', img: 'n3'
    },
    {
      id: 'q6', name: 'اشرف للدواجن', kind: 'دواجن', area: 'الحصايا',
      address: 'الحصايا، شارع حسين ابازيد، أمام مكتبة شريف', phone: '01284947630',
      lat: 24.0974365, lng: 32.9071212, open: '08:00', close: '22:00', icon: 'meat', img: 'n3'
    },
    {
      id: 'q7', name: 'دواجن الخير', kind: 'دواجن', area: '',
      address: '', phone: '01149837979',
      lat: 24.1059087, lng: 32.9230176, open: '08:00', close: '23:00', icon: 'meat', img: 'n3'
    },
    {
      id: 'q8', name: 'طيور دواجن اولاد حكيم', kind: 'دواجن', area: 'أسوان الجديدة',
      address: 'نجع الكرور، شياخة ثانية، قسم أسوان', phone: '01124694891',
      lat: 24.0479435, lng: 32.874289, open: '07:30', close: '17:00',
      fri: { open: '09:00', close: '21:00' }, icon: 'meat', img: 'n3'
    },
    {
      id: 'q9', name: 'طازة لمنتجات الدواجن', kind: 'ملحمة ودواجن', area: 'الاستاد',
      address: 'الاستاد، شياخة أولى', phone: '01115813058',
      lat: 24.0672913, lng: 32.886588, open: null, close: null, icon: 'meat', img: 'n3'
    },
    {
      id: 'q10', name: 'محل خضار', kind: 'خضار', area: 'أسوان الجديدة',
      address: '', phone: '',
      lat: 24.0505198, lng: 32.8610633, open: null, close: null, icon: 'greens', img: 'n1'
    },
    {
      id: 'q11', name: 'Safa Market', kind: 'سوبر ماركت', area: 'أسوان الجديدة',
      address: '', phone: '01157212984',
      lat: 24.0528432, lng: 32.8816382, open: null, close: null, icon: 'grocery', img: 'n8'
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
