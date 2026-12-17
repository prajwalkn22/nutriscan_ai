const BLOCKED = ['plate', 'table', 'notebook', 'mouse', 'keyboard', 'monitor', 'mug', 'teapot', 'pan', 'bowl', 'spoon', 'spatula', 'menu', 'window', 'screen', 'desk', 'chair', 'bottle', 'packet'];

const HINTS = [
  'banana', 'orange', 'lemon', 'pineapple', 'strawberry', 'pomegranate', 'fig', 'jackfruit', 'custard apple', 'granny smith', 'apple',
  'broccoli', 'cauliflower', 'cucumber', 'mushroom', 'cabbage', 'zucchini', 'artichoke', 'squash', 'bell pepper', 'corn', 'potato',
  'pizza', 'cheeseburger', 'hotdog', 'hot dog', 'burrito', 'carbonara', 'guacamole', 'meat loaf', 'potpie', 'pot pie', 'bagel', 'pretzel',
  'french loaf', 'bread', 'dough', 'ice cream', 'ice lolly', 'trifle', 'chocolate', 'eggnog', 'espresso', 'consomme', 'hot pot', 'red wine', 'coffee',
];

const QUERY_MAP: Record<string, string> = {
  banana: 'banana',
  orange: 'orange',
  lemon: 'lemon',
  pineapple: 'pineapple',
  strawberry: 'strawberry',
  fig: 'fig',
  pomegranate: 'pomegranate',
  'granny smith': 'apple',
  apple: 'apple',
  broccoli: 'broccoli',
  cauliflower: 'cauliflower',
  cucumber: 'cucumber',
  mushroom: 'mushroom',
  'head cabbage': 'cabbage',
  zucchini: 'zucchini',
  corn: 'corn',
  pizza: 'pizza',
  cheeseburger: 'cheeseburger',
  hotdog: 'hot dog',
  'hot dog': 'hot dog',
  burrito: 'burrito',
  carbonara: 'pasta',
  guacamole: 'avocado',
  'meat loaf': 'beef',
  bagel: 'bagel',
  pretzel: 'pretzel',
  'french loaf': 'bread',
  'ice cream': 'ice cream',
  'ice lolly': 'ice cream',
  espresso: 'coffee',
  'mashed potato': 'potato',
  'bell pepper': 'bell pepper',
  'butternut squash': 'squash',
  'acorn squash': 'squash',
  'spaghetti squash': 'squash',
};

export function foodQuery(label: string) {
  const raw = label.toLowerCase();
  if (BLOCKED.some((word) => raw.includes(word))) return null;
  const head = raw.split(',')[0].trim();
  if (!HINTS.some((hint) => head.includes(hint) || raw.includes(hint))) return null;
  return QUERY_MAP[head] || head;
}
