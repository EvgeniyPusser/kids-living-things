// "The world of living things": what a living house, car, plane, ship, factory, city or robot is,
// told to children in plain words. Hebrew by Claude, to be checked by a native speaker.
const img = name => './assets/world/' + name + '.jpg';
const t = (he, en) => ({ he, en });

// The body of any living thing — the same organs in a house, a car or a city.
export const anatomy = [
  { icon: '🦴', name: t('גוף ושלד', 'Body and skeleton'),
    text: t('קירות, מסגרת, גלגלים, כנפיים. בגוף חי השלד מתחזק במקום שבו עובדים עליו קשה, ויודע לסגור סדקים.', 'Walls, frame, wheels, wings. In a living body the frame gets stronger where it works hard, and can close its own cracks.'),
    nature: t('עצם נעשית עבה יותר במקום שעליו נופל העומס.', 'A bone grows thicker where the load falls on it.') },
  { icon: '👁️', name: t('חושים', 'Senses'),
    text: t('חיישנים קטנים מודדים חום, לחות, רעידות, סדקים ואור — כמו עור, עיניים ואוזניים.', 'Small sensors measure heat, damp, shaking, cracks and light — like skin, eyes and ears.'),
    nature: t('העור מרגיש חום ומגע עוד לפני שאנחנו חושבים על זה.', 'Skin feels heat and touch before we even think about it.') },
  { icon: '⚡', name: t('עצבים', 'Nerves'),
    text: t('חוטים, סיבים אופטיים דקים וגלי רדיו מעבירים אותות מהחושים אל המוח.', 'Wires, thin glass fibres and radio carry signals from the senses to the brain.'),
    nature: t('עצב מעביר "אאוץ׳!" מהאצבע למוח בפחות משנייה.', 'A nerve carries "ouch!" from your finger to your brain in less than a second.') },
  { icon: '🧠', name: t('מוח', 'Brain'),
    text: t('מחשב קטן משווה את מה שהוא מרגיש עם מה שתקין, ומחליט מה לעשות: לפתוח חלון, להאט, לקרוא לתיקון.', 'A small computer compares what it feels with what is normal and decides what to do: open a window, slow down, call for repair.'),
    nature: t('המוח שומר על חום הגוף 37 מעלות — בקיץ ובחורף.', 'The brain keeps your body at 37 degrees — in summer and in winter.') },
  { icon: '❤️', name: t('דם ומטבוליזם', 'Blood and metabolism'),
    text: t('צינורות מובילים מים, חום, אוויר ואנרגיה לכל מקום שצריך. פסולת של חלק אחד נעשית מזון לחלק אחר.', 'Pipes carry water, heat, air and energy wherever they are needed. One part’s waste becomes another part’s food.'),
    nature: t('הדם מביא חמצן ומזון לכל תא בגוף, ולוקח ממנו את הפסולת.', 'Blood brings oxygen and food to every cell, and takes the waste away.') },
  { icon: '🩹', name: t('חיסון וריפוי', 'Immunity and healing'),
    text: t('מגלה נזק ומתקן אותו בעצמו: קפסולות של דבק, חלקי חילוף, רובוטים קטנים של תיקון.', 'Finds damage and fixes it by itself: capsules of glue, spare parts, little repair robots.'),
    nature: t('שריטה נסגרת לבד תוך כמה ימים.', 'A scratch closes by itself in a few days.') },
  { icon: '🧬', name: t('זיכרון וגנים', 'Memory and genes'),
    text: t('זוכר מה קרה, ושומר את הכללים — מה מותר לשנות ומה לעולם לא. כמו מתכון של כל הגוף.', 'Remembers what happened and keeps the rules — what it may change and what never. Like a recipe for the whole body.'),
    nature: t('ה-DNA שומר את המתכון של כל היצור, ומעביר אותו לילדים.', 'DNA keeps the recipe of the whole creature and passes it to its children.') },
  { icon: '🌱', name: t('גדילה', 'Growth'),
    text: t('לאורך השנים מוסיף כוח, חדרים ויכולות חדשות — כשצריך, ולא סתם.', 'Over the years it adds strength, rooms and new abilities — when needed, not just because.'),
    nature: t('עץ מוסיף כל שנה טבעת חדשה, וענפים לכיוון האור.', 'A tree adds a new ring every year, and branches towards the light.') }
];

export const worlds = [
  {
    id: 'house', area: 'house', portal: 'buildings', guide: img('guide-1'),
    title: t('בית חי', 'Living house'),
    tagline: t('בית שמרגיש, נושם ומרפא את עצמו', 'A house that feels, breathes and heals itself'),
    today: t('היום בית הוא קופסה. אם צינור דולף בתוך הקיר, אף אחד לא יודע עד שהתקרה נרטבת. אם חם — מישהו צריך להדליק מזגן.', 'Today a house is a box. If a pipe leaks inside a wall, nobody knows until the ceiling gets wet. If it is hot, someone has to switch on the air conditioner.'),
    living: t('בית חי מרגיש סדק קטנטן הרבה לפני האנשים, מתקרר לבד כמו גבעת טרמיטים, ומתקן נזקים קטנים בעצמו. הוא זוכר כל סערה ומתכונן לבאה.', 'A living house feels a tiny crack long before people do, cools itself like a termite mound, and fixes small damage by itself. It remembers every storm and gets ready for the next one.'),
    organs: [
      { icon: '🕸️', name: t('עור בקירות', 'Skin in the walls'), text: t('חוטים דקים בתוך הקירות מרגישים סדקים, רטיבות ורעידות.', 'Thin threads inside the walls feel cracks, damp and shaking.'), nature: t('כמו עור שמרגיש כל נגיעה.', 'Like skin that feels every touch.') },
      { icon: '💧', name: t('לב וכלי דם', 'Heart and veins'), text: t('מים ואוויר חם או קריר זורמים בצינורות כמו דם. מים משומשים מתנקים וחוזרים לשימוש.', 'Water and warm or cool air flow in pipes like blood. Used water is cleaned and used again.'), nature: t('כמו לב ששולח דם לכל הגוף.', 'Like a heart sending blood all over the body.') },
      { icon: '🧠', name: t('מוח במרתף', 'Brain in the basement'), text: t('מחשב קטן מקבל אותות מכל הקירות ומחליט: לפתוח חלונות, לסגור תריסים, לקרוא לתיקון.', 'A small computer gets signals from every wall and decides: open windows, close shutters, call for repair.'), nature: t('כמו מוח ששומר על חום הגוף.', 'Like a brain keeping body temperature steady.') },
      { icon: '🩹', name: t('בטון שמרפא', 'Concrete that heals'), text: t('בתוך הבטון יש קפסולות קטנות של דבק. כשנפתח סדק, הן נשברות וממלאות אותו.', 'The concrete holds tiny capsules of glue. When a crack opens, they break and fill it.'), nature: t('כמו דם שנקרש וסוגר פצע.', 'Like blood clotting to close a cut.') },
      { icon: '🌬️', name: t('ריאות', 'Lungs'), text: t('ארובות ופתחים נותנים לבית לנשום: אוויר חם עולה למעלה, אוויר צח נכנס מלמטה.', 'Chimneys and vents let the house breathe: hot air rises out, fresh air comes in below.'), nature: t('כמו גבעת טרמיטים שנשארת קרירה במדבר.', 'Like a termite mound that stays cool in the desert.') }
    ],
    challenges: [
      t('איך הבית ידע שיש סדק, לפני שמישהו רואה אותו?', 'How will the house know about a crack before anyone sees it?'),
      t('המציאו איך בית נשאר קריר באוגוסט בלי מזגן.', 'Invent how a house stays cool in August without an air conditioner.'),
      t('רעידת אדמה טלטלה את הבית. מה הוא עושה בדקה הראשונה? ובשבוע הראשון?', 'An earthquake shook the house. What does it do in the first minute? In the first week?')
    ],
    images: [
      { src: img('house-cut'), caption: t('בית חי בחתך: הצינורות הם כלי הדם שלו', 'A living house cut open: its pipes are its veins') },
      { src: img('house-tree'), caption: t('בית שגדל כמו עץ', 'A house that grows like a tree') },
      { src: img('wall-living'), caption: t('קיר חי: עצבים ואור בתוך הקיר', 'A living wall: nerves and light inside') },
      { src: img('house-stages'), caption: t('מבית רגיל לבית חי — שלב אחרי שלב', 'From an ordinary house to a living one — step by step') },
      { src: img('wall-tunnel'), caption: t('מבפנים זה נראה כמו גוף', 'Inside it looks like a body') }
    ]
  },
  {
    id: 'vehicle', area: 'vehicle', portal: 'transport', guide: img('guide-2'),
    title: t('מכונית חיה', 'Living car'),
    tagline: t('מכונית שמרגישה את הכביש ושומרת על עצמה', 'A car that feels the road and looks after itself'),
    today: t('היום מכונית מתקלקלת פתאום. הנהג מגלה רק כשנדלקת נורה או כשהמכונית נעצרת.', 'Today a car breaks down suddenly. The driver finds out only when a light comes on or the car stops.'),
    living: t('מכונית חיה מרגישה כל חלק בגוף שלה, שמה לב שחלק מתעייף עוד לפני שהוא נשבר, מזהירה, ומשנה את הנסיעה כדי שהחלק יחזיק עד המוסך. צמיגים סוגרים חורים קטנים לבד.', 'A living car feels every part of its body, notices a part getting tired before it breaks, warns, and changes how it drives so the part lasts until the garage. Its tyres close small holes by themselves.'),
    organs: [
      { icon: '⚡', name: t('עצבים בכל הגוף', 'Nerves through the body'), text: t('חיישנים קוראים את הרעידות של כל חלק ושומעים כשמשהו "נשמע לא טוב".', 'Sensors read the vibration of every part and hear when something "sounds wrong".'), nature: t('כמו סוס שמרגיש כשהפרסה כואבת.', 'Like a horse that feels when a hoof hurts.') },
      { icon: '🔋', name: t('לב־סוללה', 'Battery heart'), text: t('האנרגיה זורמת לאן שצריך: מחממת בחורף, מקררת בקיץ, חוסכת כשהדרך ארוכה.', 'Energy flows where it is needed: warms in winter, cools in summer, saves on a long road.'), nature: t('כמו דב ששומר שומן לחורף.', 'Like a bear saving fat for winter.') },
      { icon: '🐆', name: t('רפלקסים', 'Reflexes'), text: t('אם גלגל מחליק, המכונית מגיבה מהר יותר מכל נהג.', 'If a wheel slips, the car reacts faster than any driver.'), nature: t('כמו חתול שתמיד נוחת על הרגליים.', 'Like a cat that always lands on its feet.') },
      { icon: '🩹', name: t('עור שמרפא', 'Healing skin'), text: t('צבע מיוחד סוגר שריטות קטנות כשהשמש מחממת אותו.', 'Special paint closes small scratches when the sun warms it.'), nature: t('כמו עור שמגליד.', 'Like skin growing back.') }
    ],
    challenges: [
      t('המציאו צמיג שמרפא את עצמו — טוב יותר מהדוגמה שלנו.', 'Invent a tyre that heals itself — better than our sample.'),
      t('איך מכונית "לומדת" את הרחובות של העיר שלה?', 'How does a car "learn" the streets of its town?'),
      t('מישהו פגע בדלת בחניה. מה המכונית עושה?', 'Someone hit the door in a car park. What does the car do?')
    ],
    images: [
      { src: img('car'), caption: t('מכונית חיה: העצבים והלב שלה', 'A living car: its nerves and its heart') },
      { src: img('machines'), caption: t('קטלוג של מכונות שחולמות לחיות', 'A catalogue of machines that dream of being alive') }
    ]
  },
  {
    id: 'aircraft', area: 'aircraft', portal: 'aviation', guide: img('guide-3'),
    title: t('מטוס חי', 'Living plane'),
    tagline: t('מטוס שמרגיש את הרוח בכל הגוף', 'A plane that feels the wind with its whole body'),
    today: t('היום אנשים בודקים מטוס על הקרקע עם מכשירים מיוחדים, הרבה פעמים אחרי כל טיסה.', 'Today people check a plane on the ground with special tools, often after every flight.'),
    living: t('מטוס חי מרגיש את הרוח בכנפיים כמו ציפור, משנה את צורת הכנף לכל רגע בטיסה, ואומר למכונאים בדיוק איזה חלק צריך טיפול. רובוט קטן עוזר לו בשדה התעופה.', 'A living plane feels the wind in its wings like a bird, changes the shape of its wings for every moment of flight, and tells the mechanics exactly which part needs care. A little robot helps it at the airport.'),
    organs: [
      { icon: '🪶', name: t('נוצות־חיישנים', 'Sensor feathers'), text: t('אלפי חיישנים זעירים על הכנף מרגישים כל משב רוח.', 'Thousands of tiny sensors on the wing feel every gust.'), nature: t('כמו נוצות של נשר.', 'Like an eagle’s feathers.') },
      { icon: '🦅', name: t('כנפיים שמשנות צורה', 'Shape-changing wings'), text: t('בהמראה הכנף רחבה, בטיסה מהירה היא נעשית דקה וחלקה.', 'At take-off the wing is wide; in fast flight it becomes thin and smooth.'), nature: t('כמו ציפור שפורשת או מקפלת כנפיים.', 'Like a bird spreading or folding its wings.') },
      { icon: '❄️', name: t('הגנה מקרח', 'Ice protection'), text: t('הכנף מרגישה קרח מתחיל ומחממת רק את המקום הזה.', 'The wing feels ice starting and warms just that spot.'), nature: t('כמו ברווז שנשאר חם במים קפואים.', 'Like a duck staying warm in icy water.') },
      { icon: '🤖', name: t('חבר רובוט', 'Robot friend'), text: t('על הקרקע רובוט קטן בודק, מנקה ומתקן מה שהמטוס ביקש.', 'On the ground a little robot checks, cleans and fixes what the plane asked for.'), nature: t('כמו ציפור קטנה שמנקה את השיניים של תנין.', 'Like the little bird that cleans a crocodile’s teeth.') }
    ],
    challenges: [
      t('איך כנף משנה צורה כמו כנף של ציפור?', 'How can a wing change its shape like a bird’s?'),
      t('המציאו את הרובוט הקטן שעוזר למטוס על הקרקע. מה הוא יודע לעשות?', 'Invent the little robot that helps the plane on the ground. What can it do?'),
      t('המטוס עבר דרך ברד. איך הוא בודק את עצמו?', 'The plane flew through hail. How does it check itself?')
    ],
    images: [
      { src: img('plane-face'), caption: t('מטוס עם פרצוף — הוא רואה ומרגיש', 'A plane with a face — it sees and feels') },
      { src: img('plane-robot'), caption: t('מטוס חי וחבר הרובוט שלו', 'A living plane and its robot friend') }
    ]
  },
  {
    id: 'ship', area: 'ship', portal: 'transport', guide: img('guide-4'),
    title: t('ספינה וחללית חיות', 'Living ship and spaceship'),
    tagline: t('ספינה שמרפאת את הגוף שלה וחיה בים כמו לווייתן', 'A ship that heals its hull and lives in the sea like a whale'),
    today: t('היום ספינות מחלידות, צדפות גדלות על הגוף ומאטות אותן, וכל כמה שנים הספינה נכנסת למספנה לתיקונים.', 'Today ships rust, shells grow on the hull and slow them down, and every few years the ship goes into a dry dock for repairs.'),
    living: t('ספינה חיה מנקה את העור שלה כמו דולפין, סוגרת חורים קטנים בגוף, ובמסע ארוך מגדלת מזון וממחזרת מים בתוכה — כמו אי קטן שצף. חללית צריכה את זה עוד יותר: בחלל אין מוסך!', 'A living ship cleans its skin like a dolphin, closes small holes in its hull, and on a long voyage grows food and recycles water inside — like a small floating island. A spaceship needs this even more: there is no garage in space!'),
    organs: [
      { icon: '🐬', name: t('עור שנשאר נקי', 'Skin that stays clean'), text: t('פני הגוף משתנים כל הזמן, ושום דבר לא מצליח להיתפס עליהם.', 'The hull’s surface keeps changing, so nothing manages to stick to it.'), nature: t('כמו עור של דולפין.', 'Like a dolphin’s skin.') },
      { icon: '🩹', name: t('גוף שסוגר חורים', 'A hull that closes holes'), text: t('בין שתי שכבות יש חומר שמתנפח במגע עם מים וסוגר את החור.', 'Between two layers sits a material that swells when water touches it and seals the hole.'), nature: t('כמו עץ שמכסה פצע בשרף.', 'Like a tree covering a wound with resin.') },
      { icon: '🌿', name: t('גן בפנים', 'A garden inside'), text: t('צמחים בתוך הספינה נותנים מזון ואוויר, ומנקים את המים.', 'Plants inside the ship give food and air, and clean the water.'), nature: t('כמו יער קטן שחי בתוך צנצנת סגורה.', 'Like a little forest living in a closed jar.') },
      { icon: '🐋', name: t('שמיעה מתחת למים', 'Hearing underwater'), text: t('הספינה שומעת סלעים, סערות ולווייתנים, ומשנה דרך.', 'The ship hears rocks, storms and whales, and changes course.'), nature: t('כמו לווייתן ששר ומקשיב להד.', 'Like a whale singing and listening to the echo.') }
    ],
    challenges: [
      t('איך הגוף של הספינה נשאר נקי בלי צבע רעיל?', 'How does the hull stay clean without poisonous paint?'),
      t('המציאו חללית שמגדלת לעצמה מזון למסע למאדים.', 'Invent a spaceship that grows its own food for a trip to Mars.'),
      t('משהו פגע בגוף הספינה רחוק מהחוף. מה קורה עכשיו?', 'Something hit the hull far from shore. What happens now?')
    ],
    images: [{ src: img('ship'), caption: t('ספינה חיה בחתך: כלי הדם והחדרים שלה', 'A living ship cut open: its veins and rooms') }]
  },
  {
    id: 'factory', area: 'factory', portal: 'other', guide: img('guide-1'),
    title: t('מפעל חי', 'Living factory'),
    tagline: t('מפעל שהופך פסולת למזון בשביל עצמו', 'A factory that turns its waste into food for itself'),
    today: t('היום מכונות במפעל עובדות לפי תוכנית. אם משהו נשבר — כל הפס נעצר. הפסולת הולכת לזבל.', 'Today factory machines follow a program. If something breaks, the whole line stops. Waste goes to the rubbish.'),
    living: t('מפעל חי מרגיש כשמכונה מתעייפת, מעביר את העבודה למכונות אחרות, מתקן את עצמו, ומשתמש בפסולת שלו כחומר גלם — כמו יער שבו שום דבר אינו זבל. עוד אף אחד לא צייר מפעל חי — אולי את/ה הראשון/ה!', 'A living factory feels when a machine gets tired, moves the work to other machines, repairs itself, and uses its own waste as material — like a forest where nothing is rubbish. Nobody has drawn a living factory yet — you could be the first!'),
    organs: [
      { icon: '♻️', name: t('מטבוליזם', 'Metabolism'), text: t('מה שנשאר מעבודה אחת נעשה חומר לעבודה הבאה.', 'What is left over from one job becomes material for the next.'), nature: t('כמו יער: עלים נושרים נעשים אדמה לעצים חדשים.', 'Like a forest: fallen leaves become soil for new trees.') },
      { icon: '🐜', name: t('עבודת צוות', 'Teamwork'), text: t('אם מכונה אחת עייפה, האחרות לוקחות ממנה חלק מהעבודה.', 'If one machine is tired, the others take over part of its work.'), nature: t('כמו נמלים שמחליפות זו את זו.', 'Like ants taking each other’s place.') },
      { icon: '🔧', name: t('ריפוי', 'Healing'), text: t('המפעל מדפיס לעצמו חלקי חילוף ומחליף אותם בלי לעצור.', 'The factory prints its own spare parts and swaps them without stopping.'), nature: t('כמו לטאה שמגדלת זנב חדש.', 'Like a lizard growing a new tail.') },
      { icon: '📒', name: t('זיכרון', 'Memory'), text: t('זוכר אילו הגדרות עבדו הכי טוב, ומלמד את המכונות החדשות.', 'Remembers which settings worked best, and teaches the new machines.'), nature: t('כמו דבורים ותיקות שמלמדות את הצעירות.', 'Like old bees teaching the young ones.') }
    ],
    challenges: [
      t('ציירו מפעל חי — עוד אף אחד לא עשה את זה!', 'Draw a living factory — nobody has done it yet!'),
      t('מה המפעל עושה עם הפסולת שלו?', 'What does the factory do with its waste?'),
      t('זרוע רובוטית אחת נשברה. איך המפעל ממשיך לעבוד?', 'One robot arm broke. How does the factory keep working?')
    ],
    images: [
      { src: img('factory'), caption: t('מפעל של היום: חכם, אבל עוד לא חי', 'A factory today: clever, but not alive yet') },
      { src: img('robot-builder'), caption: t('רובוט בונה עולם — מה הוא יבנה?', 'A robot building a world — what will it build?') }
    ]
  },
  {
    id: 'city', area: 'city', portal: 'infrastructure', guide: img('guide-2'),
    title: t('עיר חיה', 'Living city'),
    tagline: t('עיר עם כלי דם, עצבים וריאות', 'A city with veins, nerves and lungs'),
    today: t('היום בעיר כל מערכת חיה לבד: מים, חשמל, אשפה, תחבורה. כשמשהו מתקלקל, אנשים מתקשרים זה לזה שעות.', 'Today every system in a city lives on its own: water, electricity, rubbish, transport. When something breaks, people phone each other for hours.'),
    living: t('עיר חיה היא כמו גוף אחד גדול: מים, אנרגיה ומידע זורמים בה כמו דם ועצבים. הפסולת של מקום אחד היא מזון למקום אחר. העיר מרגישה פקקים, חום והצפות ופועלת מיד.', 'A living city is like one big body: water, energy and information flow through it like blood and nerves. One place’s waste is another place’s food. The city feels traffic jams, heat and floods and acts at once.'),
    organs: [
      { icon: '🩸', name: t('כלי דם', 'Veins'), text: t('צינורות וכבלים מביאים מים ואנרגיה למקום שבו צריך אותם עכשיו.', 'Pipes and cables bring water and energy to where they are needed right now.'), nature: t('כמו דם שזורם יותר לשריר שעובד.', 'Like blood flowing more to a working muscle.') },
      { icon: '⚡', name: t('עצבים של מידע', 'Nerves of information'), text: t('חיישנים בכל רחוב מספרים לעיר מה קורה בה.', 'Sensors in every street tell the city what is happening.'), nature: t('כמו עצבים שמגיעים לכל אצבע.', 'Like nerves reaching every finger.') },
      { icon: '🌳', name: t('ריאות', 'Lungs'), text: t('פארקים וגגות ירוקים מנקים את האוויר ומקררים את העיר.', 'Parks and green roofs clean the air and cool the city.'), nature: t('כמו ריאות שמחליפות אוויר.', 'Like lungs exchanging air.') },
      { icon: '♻️', name: t('קיבה', 'Stomach'), text: t('"נהרות" של פלסטיק ומתכת חוזרים למפעלים במקום להיזרק.', '"Rivers" of plastic and metal flow back to factories instead of being thrown away.'), nature: t('כמו קיבה שמפרקת מזון לחומרים שהגוף צריך.', 'Like a stomach breaking food into what the body needs.') }
    ],
    challenges: [
      t('המציאו איך "כלי הדם" של העיר שולחים אנרגיה בדיוק לאן שצריך.', 'Invent how the city’s "veins" send energy exactly where it is needed.'),
      t('מה העיר עושה בגל חום?', 'What does the city do in a heat wave?'),
      t('איך רחוב מתקן בעצמו בור בכביש?', 'How does a street fix a pothole by itself?')
    ],
    images: [
      { src: img('city-tree'), caption: t('עיר כמו עץ: שורשים של אנרגיה, ענפים של מידע', 'A city like a tree: roots of energy, branches of information') },
      { src: img('city-flows'), caption: t('הזרמים של עיר חיה', 'The flows of a living city') },
      { src: img('city-veins'), caption: t('כלי הדם של העיר', 'The city’s veins') },
      { src: img('city-grid'), caption: t('רשת אנרגיה חיה מתחת לאדמה', 'A living energy network under the ground') }
    ]
  },
  {
    id: 'robot', area: 'robot', portal: 'robotics', guide: img('guide-3'),
    title: t('רובוט חי', 'Living robot'),
    tagline: t('רובוט שלומד, מרפא את עצמו וגדל יחד איתך', 'A robot that learns, heals and grows with you'),
    today: t('היום רובוט עושה מה שתכנתו אותו לעשות. אם מפרק נשבר — מישהו צריך לתקן.', 'Today a robot does what it was programmed to do. If a joint breaks, someone has to fix it.'),
    living: t('רובוט חי מרגיש את המפרקים שלו, הולך אחרת כשרגל כואבת — כמו כלב עם כפה פצועה — מתקן את עצמו, ולומד מרובוטים אחרים מה הצליח.', 'A living robot feels its joints, walks differently when a leg hurts — like a dog with a sore paw — repairs itself, and learns from other robots what worked.'),
    organs: [
      { icon: '🦵', name: t('מפרקים שמרגישים', 'Joints that feel'), text: t('בכל מפרק יש חיישן שיודע כמה הוא עייף.', 'Every joint has a sensor that knows how tired it is.'), nature: t('כמו ברך שמרגישה כשרצנו יותר מדי.', 'Like a knee that feels when we ran too much.') },
      { icon: '⚖️', name: t('שיווי משקל', 'Balance'), text: t('הרובוט מרגיש אם הוא נוטה ליפול ומתקן מיד.', 'The robot feels when it starts to fall and corrects at once.'), nature: t('כמו האוזן הפנימית שלנו.', 'Like our inner ear.') },
      { icon: '🤝', name: t('לומד מחברים', 'Learns from friends'), text: t('מה שרובוט אחד למד, כל הרובוטים יודעים.', 'What one robot learned, all robots know.'), nature: t('כמו להקת ציפורים שעפה יחד.', 'Like a flock of birds flying together.') },
      { icon: '🔧', name: t('ריפוי עצמי', 'Self-repair'), text: t('מחליף לבד חלק שנשחק, או מבקש מרובוט חבר עזרה.', 'Swaps a worn part by itself, or asks a robot friend for help.'), nature: t('כמו כוכב ים שמגדל זרוע חדשה.', 'Like a starfish growing a new arm.') }
    ],
    challenges: [
      t('המציאו רובוט שעוזר לבית חי.', 'Invent a robot that helps a living house.'),
      t('איך רובוט הולך עם רגל פגועה?', 'How does a robot walk with a hurt leg?'),
      t('מה רובוט אחד מלמד את כל האחרים?', 'What does one robot teach all the others?')
    ],
    images: [
      { src: img('robot-dog'), caption: t('רובוט על ארבע — כמו כלב', 'A four-legged robot — like a dog') },
      { src: img('robot-world'), caption: t('עולם של רובוטים, בתים ומכונות', 'A world of robots, houses and machines') }
    ]
  }
];

// How living things get cleverer: five steps.
export const mindSteps = [
  { name: t('מרגיש', 'Feels'), text: t('קולט מה קורה: חום, רעד, אור.', 'Notices what is happening: heat, shaking, light.') },
  { name: t('מגיב', 'Reacts'), text: t('עונה מיד, בלי לחשוב — כמו יד שבורחת מסיר חם.', 'Answers at once, without thinking — like a hand jumping away from a hot pot.') },
  { name: t('זוכר', 'Remembers'), text: t('שם לב למה שחוזר, ומתכונן מראש — כמו כלב שיודע מתי הולכים לטייל.', 'Notices what repeats and gets ready — like a dog that knows when it is walk time.') },
  { name: t('חושב', 'Thinks'), text: t('מתכנן, מנסה דרכים חדשות ומשפר את עצמו — כמו עורב שמשתמש במקל.', 'Plans, tries new ways and improves itself — like a crow using a stick as a tool.') },
  { name: t('מתפתח יחד', 'Grows together'), text: t('משתף את מה שלמד, וכולם נעשים חכמים יותר — כמו כוורת דבורים.', 'Shares what it learned, and everyone gets cleverer — like a beehive.') }
];

// Shared memory (Zhenya's egregore), and how the same thing happens to ideas on this site.
export const collective = [
  t('דמיינו אלף בתים חיים בעיר. בית אחד עבר סערה קשה ולמד: "כשהרוח מגיעה מהים — לסגור את התריסים בצד המערבי".', 'Imagine a thousand living houses in a city. One house went through a bad storm and learned: "when the wind comes from the sea, close the shutters on the west side".'),
  t('הוא שולח את מה שלמד לזיכרון משותף — מעין ענן של ידע. בסערה הבאה כל אלף הבתים כבר יודעים מה לעשות. לזה קוראים זיכרון קולקטיבי.', 'It sends what it learned to a shared memory — a kind of cloud of knowledge. In the next storm all thousand houses already know what to do. This is called collective memory.'),
  t('אותו דבר קורה כאן באתר עם רעיונות: רעיון שלך יכול לגדול ברעיון של מישהו אחר, וממנו עוד רעיון. "שושלת הרעיון" מראה את כל המשפחה, ואף פעם לא שוכחת מי התחיל.', 'The same thing happens here with ideas: your idea can grow into someone else’s idea, and that into another. The "idea family tree" shows the whole family and never forgets who started it.'),
  t('מדענים חוקרים איך רעיונות עוברים בירושה ומתפתחים יחד. ההמצאות שלכם עוזרות להם להבין את זה.', 'Scientists study how ideas are inherited and grow together. Your inventions help them understand it.')
];
