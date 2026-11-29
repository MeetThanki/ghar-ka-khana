// Starter menu (veg only for now) and default settings.
// Every dish has an English name (shown in the app) and a Hindi name (sent to the cook).

export const CATEGORIES = ['Tiffin', 'Paratha', 'Drinks', 'Dal', 'Sabzi', 'Paneer', 'Roti & Rice', 'Sides', 'Sweets'];

export const MEALS = ['breakfast', 'lunch', 'dinner'];

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const MEAL_CODES = { B: 'breakfast', L: 'lunch', D: 'dinner' };

const dish = (en, hi, cat, codes, extra = {}) => ({
  id: slug(en),
  en,
  hi,
  cat,
  veg: true,
  meals: [...codes].map(c => MEAL_CODES[c]),
  steps: [],
  video: '',
  note: '',
  alwaysRecipe: false,
  ...extra,
});

export const SEED_DISHES = [
  // Breakfast
  dish('Poha', 'पोहा', 'Tiffin', 'B'),
  dish('Upma', 'उपमा', 'Tiffin', 'B'),
  dish('Besan Chilla', 'बेसन चीला', 'Tiffin', 'B'),
  dish('Idli Sambar', 'इडली सांभर', 'Tiffin', 'B'),
  dish('Dosa', 'डोसा', 'Tiffin', 'BD'),
  dish('Uttapam', 'उत्तपम', 'Tiffin', 'B'),
  dish('Sabudana Khichdi', 'साबूदाना खिचड़ी', 'Tiffin', 'B'),
  dish('Dhokla', 'ढोकला', 'Tiffin', 'B'),
  dish('Puri Bhaji', 'पूरी भाजी', 'Tiffin', 'B'),
  dish('Veg Sandwich', 'वेज सैंडविच', 'Tiffin', 'B'),
  dish('Bread Butter', 'ब्रेड बटर', 'Tiffin', 'B'),
  dish('Aloo Paratha', 'आलू पराठा', 'Paratha', 'BD'),
  dish('Gobi Paratha', 'गोभी पराठा', 'Paratha', 'BD'),
  dish('Methi Thepla', 'मेथी थेपला', 'Paratha', 'BD'),
  dish('Chai', 'चाय', 'Drinks', 'B'),
  dish('Coffee', 'कॉफ़ी', 'Drinks', 'B'),

  // Lunch & dinner
  dish('Dal Tadka', 'दाल तड़का', 'Dal', 'LD'),
  dish('Dal Fry', 'दाल फ्राई', 'Dal', 'LD'),
  dish('Moong Dal', 'मूंग दाल', 'Dal', 'LD'),
  dish('Rajma', 'राजमा', 'Dal', 'LD'),
  dish('Chole', 'छोले', 'Dal', 'LD'),
  dish('Kadhi', 'कढ़ी', 'Dal', 'LD'),
  dish('Aloo Gobi', 'आलू गोभी', 'Sabzi', 'LD'),
  dish('Bhindi Fry', 'भिंडी फ्राई', 'Sabzi', 'LD'),
  dish('Baingan Bharta', 'बैंगन भर्ता', 'Sabzi', 'LD'),
  dish('Mix Veg', 'मिक्स वेज', 'Sabzi', 'LD'),
  dish('Aloo Matar', 'आलू मटर', 'Sabzi', 'LD'),
  dish('Lauki Sabzi', 'लौकी की सब्ज़ी', 'Sabzi', 'LD'),
  dish('Dum Aloo', 'दम आलू', 'Sabzi', 'LD'),
  dish('Patta Gobi Sabzi', 'पत्ता गोभी की सब्ज़ी', 'Sabzi', 'LD'),
  dish('Sev Tamatar', 'सेव टमाटर', 'Sabzi', 'LD', {
    steps: [
      'तेल में राई, जीरा और हींग डालें',
      'प्याज़ और टमाटर डालकर पकाएँ',
      'नमक, हल्दी, मिर्च डालें',
      'परोसते समय ऊपर से सेव डालें',
    ],
    note: 'ग्रेवी पतली रखें, घर जैसी',
  }),
  dish('Palak Paneer', 'पालक पनीर', 'Paneer', 'LD'),
  dish('Matar Paneer', 'मटर पनीर', 'Paneer', 'LD'),
  dish('Paneer Butter Masala', 'पनीर बटर मसाला', 'Paneer', 'LD'),
  dish('Paneer Bhurji', 'पनीर भुर्जी', 'Paneer', 'LD'),
  dish('Roti', 'रोटी', 'Roti & Rice', 'LD'),
  dish('Phulka', 'फुलका', 'Roti & Rice', 'LD'),
  dish('Plain Paratha', 'सादा पराठा', 'Roti & Rice', 'LD'),
  dish('Puri', 'पूरी', 'Roti & Rice', 'LD'),
  dish('Plain Rice', 'सादा चावल', 'Roti & Rice', 'LD'),
  dish('Jeera Rice', 'जीरा राइस', 'Roti & Rice', 'LD'),
  dish('Veg Pulao', 'वेज पुलाव', 'Roti & Rice', 'LD'),
  dish('Khichdi', 'खिचड़ी', 'Roti & Rice', 'LD'),
  dish('Raita', 'रायता', 'Sides', 'LD'),
  dish('Salad', 'सलाद', 'Sides', 'LD'),
  dish('Papad', 'पापड़', 'Sides', 'LD'),
  dish('Curd', 'दही', 'Sides', 'LD'),
  dish('Pickle', 'अचार', 'Sides', 'LD'),
  dish('Kheer', 'खीर', 'Sweets', 'LD'),
  dish('Suji Halwa', 'सूजी हलवा', 'Sweets', 'LD'),
  dish('Gajar Halwa', 'गाजर हलवा', 'Sweets', 'LD'),
  dish('Gulab Jamun', 'गुलाब जामुन', 'Sweets', 'LD'),
];

export const DEFAULT_SETTINGS = {
  cookName: '',
  cookNameHi: '',
  cookPhone: '',
  family: [
    { en: 'Meet', hi: 'मीत', email: '' },
    { en: 'Parashar', hi: 'पराशर', email: '' },
  ],
  autoPick: true,
  groceryLine: true,
};

export const newDishId = en => `${slug(en) || 'dish'}-${Date.now().toString(36)}`;
