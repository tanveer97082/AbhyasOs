  const JNVST_SET_A = [
    // ================= Mental Ability (40) =================
    q$1(
      "Next number: 3, 6, 11, 18, 27, ?",
      "अगली संख्या: 3, 6, 11, 18, 27, ?",
      ["35", "38", "40", "36"],
      1,
      "MAT · Series",
      "Differences are 3, 5, 7, 9, 11 → 27 + 11 = 38.",
      "अंतर 3, 5, 7, 9, 11 हैं → 27 + 11 = 38।"
    ),
    q$1(
      "Odd one out: 2, 4, 6, 9, 10",
      "विषम चुनें: 2, 4, 6, 9, 10",
      ["2", "4", "9", "10"],
      2,
      "MAT · Odd One Out",
      "9 is an odd number; all the others are even.",
      "9 विषम संख्या है; बाकी सब सम हैं।"
    ),
    q$1(
      "Next letter: A, C, F, J, O, ?",
      "अगला अक्षर: A, C, F, J, O, ?",
      ["T", "U", "V", "S"],
      1,
      "MAT · Letter Series",
      "Steps of +2, +3, +4, +5, +6 → O + 6 = U.",
      "चरण +2, +3, +4, +5, +6 → O + 6 = U।"
    ),
    q$1(
      "If CAT is written as DBU, then DOG is written as:",
      "यदि CAT को DBU लिखा जाता है, तो DOG को लिखेंगे:",
      ["EPH", "EOH", "FPH", "EPG"],
      0,
      "MAT · Coding",
      "Each letter moves one step forward: D→E, O→P, G→H.",
      "हर अक्षर एक कदम आगे: D→E, O→P, G→H।"
    ),
    q$1(
      "A man walks 5 km north, 3 km east, then 5 km south. How far is he from his starting point?",
      "एक आदमी 5 किमी उत्तर, 3 किमी पूर्व, फिर 5 किमी दक्षिण चला। वह प्रारंभ से कितना दूर है?",
      ["3 km", "5 km", "8 km", "13 km"],
      0,
      "MAT · Direction",
      "North and south cancel out; he is 3 km east of the start.",
      "उत्तर और दक्षिण कट जाते हैं; वह प्रारंभ से 3 किमी पूर्व में है।"
    ),
    q$1(
      "In a row of 20 children, Ramesh is 7th from the left. What is his position from the right?",
      "20 बच्चों की पंक्ति में रमेश बाएँ से 7वाँ है। दाएँ से उसका स्थान क्या है?",
      ["13", "14", "15", "12"],
      1,
      "MAT · Ranking",
      "20 − 7 + 1 = 14th from the right.",
      "20 − 7 + 1 = दाएँ से 14वाँ।"
    ),
    q$1(
      "Ravi is 8 years old. His mother is 4 times his age. What will be her age after 2 years?",
      "रवि 8 वर्ष का है। उसकी माँ उसकी आयु से 4 गुना है। 2 वर्ष बाद माँ की आयु क्या होगी?",
      ["32", "34", "36", "30"],
      1,
      "MAT · Age",
      "Mother is 32 now; after 2 years she will be 34.",
      "माँ अभी 32 की है; 2 वर्ष बाद 34 की होगी।"
    ),
    q$1(
      "Which digit looks the same in a mirror?",
      "कौन-सा अंक दर्पण में वैसा ही दिखता है?",
      ["2", "5", "8", "7"],
      2,
      "MAT · Mirror Image",
      "8 is symmetric; 2, 5 and 7 change in a mirror.",
      "8 सममित है; 2, 5 और 7 दर्पण में बदल जाते हैं।"
    ),
    q$1(
      "If today is Monday, what day will it be after 15 days?",
      "आज सोमवार है, तो 15 दिन बाद कौन-सा दिन होगा?",
      ["Sunday", "Tuesday", "Monday", "Wednesday"],
      1,
      "MAT · Calendar",
      "15 ÷ 7 leaves remainder 1 → Monday + 1 = Tuesday.",
      "15 ÷ 7 का शेष 1 → सोमवार + 1 = मंगलवार।"
    ),
    q$1(
      "What is the angle between the hands of a clock at 3 o'clock?",
      "3 बजे घड़ी की सुइयों के बीच कितना कोण बनता है?",
      ["60 degrees", "90 degrees", "120 degrees", "45 degrees"],
      1,
      "MAT · Clock",
      "Each hour = 30 degrees; 3 hours → 90 degrees.",
      "हर घंटा = 30 अंश; 3 घंटे → 90 अंश।"
    ),
    q$1(
      "Next number: 1, 4, 9, 16, 25, ?",
      "अगली संख्या: 1, 4, 9, 16, 25, ?",
      ["30", "36", "34", "49"],
      1,
      "MAT · Series",
      "These are squares: 1², 2², … 6² = 36.",
      "ये वर्ग हैं: 1², 2², … 6² = 36।"
    ),
    q$1(
      "Which is the 7th letter from the right in the English alphabet?",
      "अंग्रेज़ी वर्णमाला में दाएँ से 7वाँ अक्षर कौन-सा है?",
      ["S", "T", "U", "R"],
      1,
      "MAT · Alphabet",
      "26 − 7 + 1 = 20 → the 20th letter is T.",
      "26 − 7 + 1 = 20 → 20वाँ अक्षर T है।"
    ),
    q$1(
      "Sita says pointing to a man: He is the son of my mother. Who is the man to Sita?",
      "सीता एक आदमी की ओर इशारा करके कहती है: वह मेरी माँ का बेटा है। सीता के लिए वह कौन है?",
      ["Father", "Uncle", "Brother", "Son"],
      2,
      "MAT · Relation",
      "Mother's son is her brother.",
      "माँ का बेटा उसका भाई है।"
    ),
    q$1(
      "Odd one out: Triangle, Square, Circle, Rectangle",
      "विषम चुनें: त्रिभुज, वर्ग, वृत्त, आयत",
      ["Triangle", "Square", "Circle", "Rectangle"],
      2,
      "MAT · Odd One Out",
      "A circle has no corners; the others have straight sides and corners.",
      "वृत्त में कोई कोना नहीं; बाकी में सीधी भुजाएँ और कोने हैं।"
    ),
    q$1(
      "Which of these is a prime number?",
      "इनमें से कौन अभाज्य संख्या है?",
      ["21", "27", "29", "33"],
      2,
      "MAT · Numbers",
      "29 is prime; 21, 27 and 33 are divisible by 3.",
      "29 अभाज्य है; 21, 27 और 33 में 3 का भाग जाता है।"
    ),
    q$1(
      "Arrange in dictionary order: Cat, Bat, Ant, Dog. Which comes second?",
      "शब्दकोश क्रम में रखें: Cat, Bat, Ant, Dog। दूसरा कौन आएगा?",
      ["Ant", "Bat", "Cat", "Dog"],
      1,
      "MAT · Ordering",
      "Order is Ant, Bat, Cat, Dog → second is Bat.",
      "क्रम है Ant, Bat, Cat, Dog → दूसरा Bat।"
    ),
    q$1(
      "Next number: 5, 10, 20, 40, ?",
      "अगली संख्या: 5, 10, 20, 40, ?",
      ["60", "70", "80", "100"],
      2,
      "MAT · Series",
      "Each number doubles → 40 × 2 = 80.",
      "हर संख्या दोगुनी होती है → 40 × 2 = 80।"
    ),
    q$1(
      "Odd pair: 2-4, 3-9, 4-16, 5-30",
      "विषम जोड़ा: 2-4, 3-9, 4-16, 5-30",
      ["2-4", "3-9", "4-16", "5-30"],
      3,
      "MAT · Odd Pair",
      "Each second number is the square (5²=25, not 30).",
      "हर दूसरी संख्या वर्ग है (5²=25, 30 नहीं)।"
    ),
    q$1(
      "If 2★3 = 6 and 3★4 = 12, then 4★5 = ?",
      "यदि 2★3 = 6 और 3★4 = 12, तो 4★5 = ?",
      ["18", "20", "24", "16"],
      1,
      "MAT · Pattern",
      "★ means multiplication → 4 × 5 = 20.",
      "★ का अर्थ गुणा है → 4 × 5 = 20।"
    ),
    q$1(
      "How many times does the digit 7 appear from 1 to 100?",
      "1 से 100 तक अंक 7 कितनी बार आता है?",
      ["10", "19", "20", "21"],
      2,
      "MAT · Counting",
      "10 times in ones (7,17,…97) + 10 times in tens (70–79) = 20.",
      "इकाई में 10 बार + दहाई में 10 बार (70–79) = 20।"
    ),
    q$1(
      "How many vowels are there in the word EDUCATION?",
      "EDUCATION शब्द में कितने स्वर हैं?",
      ["4", "5", "6", "3"],
      1,
      "MAT · Words",
      "E, U, A, I, O → 5 vowels.",
      "E, U, A, I, O → 5 स्वर।"
    ),
    q$1(
      "Facing north, you turn right twice. Which direction are you facing now?",
      "उत्तर की ओर मुँह करके दो बार दाएँ मुड़े। अब किस दिशा में हैं?",
      ["North", "East", "South", "West"],
      2,
      "MAT · Direction",
      "North → East → South.",
      "उत्तर → पूर्व → दक्षिण।"
    ),
    q$1(
      "Next letter: Z, X, V, T, ?",
      "अगला अक्षर: Z, X, V, T, ?",
      ["R", "S", "P", "Q"],
      0,
      "MAT · Letter Series",
      "Moving 2 letters back each time → R.",
      "हर बार 2 अक्षर पीछे → R।"
    ),
    q$1(
      "Which is heavier: 1 kg of cotton or 1 kg of iron?",
      "कौन भारी है: 1 किलो रुई या 1 किलो लोहा?",
      ["Iron", "Cotton", "Both equal", "Depends on shape"],
      2,
      "MAT · Reasoning",
      "Both weigh exactly 1 kg.",
      "दोनों का भार ठीक 1 किलो है।"
    ),
    q$1(
      "Odd one out: Rose, Lotus, Marigold, Mango",
      "विषम चुनें: गुलाब, कमल, गेंदा, आम",
      ["Rose", "Lotus", "Marigold", "Mango"],
      3,
      "MAT · Odd One Out",
      "Mango is a fruit; the rest are flowers.",
      "आम फल है; बाकी फूल हैं।"
    ),
    q$1(
      "If MAN = 28 (13+1+14), then SUN = ?",
      "यदि MAN = 28 (13+1+14), तो SUN = ?",
      ["50", "54", "52", "56"],
      1,
      "MAT · Coding",
      "S19 + U21 + N14 = 54.",
      "S19 + U21 + N14 = 54।"
    ),
    q$1(
      "Next number: 2, 3, 5, 7, 11, ?",
      "अगली संख्या: 2, 3, 5, 7, 11, ?",
      ["12", "13", "15", "14"],
      1,
      "MAT · Series",
      "Prime numbers → next is 13.",
      "अभाज्य संख्याएँ → अगली 13 है।"
    ),
    q$1(
      "Eye : See :: Ear : ?",
      "आँख : देखना :: कान : ?",
      ["Speak", "Hear", "Walk", "Smell"],
      1,
      "MAT · Analogy",
      "Eye is used to see, ear is used to hear.",
      "आँख देखने के लिए, कान सुनने के लिए।"
    ),
    q$1(
      "Ravi is 12th from the top and 15th from the bottom. How many students are there?",
      "रवि ऊपर से 12वाँ और नीचे से 15वाँ है। कुल कितने विद्यार्थी?",
      ["25", "26", "27", "24"],
      1,
      "MAT · Ranking",
      "12 + 15 − 1 = 26.",
      "12 + 15 − 1 = 26।"
    ),
    q$1(
      "A clock shows 3:00. What time appears in a mirror?",
      "घड़ी 3:00 दिखाती है। दर्पण में क्या समय दिखेगा?",
      ["9:00", "3:00", "6:00", "12:00"],
      0,
      "MAT · Mirror Time",
      "Mirror time = 11:60 − shown time → 11:60 − 3:00 = 8:60 = 9:00.",
      "दर्पण समय = 11:60 − दिखाया समय → 9:00।"
    ),
    q$1(
      "Smallest 3-digit number divisible by 9?",
      "9 से विभाज्य सबसे छोटी 3-अंकीय संख्या?",
      ["100", "108", "111", "117"],
      1,
      "MAT · Numbers",
      "100 ÷ 9 leaves 1 → next multiple is 108.",
      "100 ÷ 9 में 1 शेष → अगला गुणज 108 है।"
    ),
    q$1(
      "Which letter is 4th to the left of K?",
      "K से चौथा बाएँ कौन-सा अक्षर है?",
      ["F", "G", "H", "I"],
      1,
      "MAT · Alphabet",
      "A B C D E F G H I J K → G is 4 left of K.",
      "G, K से चार स्थान बाएँ है।"
    ),
    q$1(
      "Next number: 1, 8, 27, 64, ?",
      "अगली संख्या: 1, 8, 27, 64, ?",
      ["100", "121", "125", "216"],
      2,
      "MAT · Series",
      "Cubes: 1³, 2³, 3³, 4³ → 5³ = 125.",
      "घन: 1³, 2³, 3³, 4³ → 5³ = 125।"
    ),
    q$1(
      "Odd one out: 12, 18, 24, 27",
      "विषम चुनें: 12, 18, 24, 27",
      ["12", "18", "24", "27"],
      3,
      "MAT · Odd One Out",
      "27 is not divisible by 6; the rest are.",
      "27 में 6 का भाग नहीं जाता; बाकी में जाता है।"
    ),
    q$1(
      "If P > Q and Q > R, then which is true?",
      "यदि P > Q और Q > R, तो कौन सत्य है?",
      ["P < R", "P > R", "P = R", "R > P"],
      1,
      "MAT · Reasoning",
      "P is greater than Q and Q greater than R → P > R.",
      "P, Q से बड़ा और Q, R से बड़ा → P > R।"
    ),
    q$1(
      "How many letters come between A and E in the alphabet?",
      "वर्णमाला में A और E के बीच कितने अक्षर हैं?",
      ["2", "3", "4", "5"],
      1,
      "MAT · Alphabet",
      "B, C, D → 3 letters.",
      "B, C, D → 3 अक्षर।"
    ),
    q$1(
      "Next number: 1, 2, 4, 7, 11, 16, ?",
      "अगली संख्या: 1, 2, 4, 7, 11, 16, ?",
      ["21", "22", "23", "20"],
      1,
      "MAT · Series",
      "Differences 1, 2, 3, 4, 5, 6 → 16 + 6 = 22.",
      "अंतर 1, 2, 3, 4, 5, 6 → 16 + 6 = 22।"
    ),
    q$1(
      "Which word CANNOT be made from the letters of EDUCATION?",
      "EDUCATION के अक्षरों से कौन-सा शब्द नहीं बन सकता?",
      ["TEA", "DATE", "DOG", "NICE"],
      2,
      "MAT · Words",
      "DOG needs G, which is not in EDUCATION.",
      "DOG के लिए G चाहिए जो EDUCATION में नहीं है।"
    ),
    q$1(
      "Largest 2-digit prime number?",
      "सबसे बड़ी 2-अंकीय अभाज्य संख्या?",
      ["91", "95", "97", "99"],
      2,
      "MAT · Numbers",
      "97 is prime; 91 = 7×13, 95 = 5×19, 99 = 9×11.",
      "97 अभाज्य है; 91 = 7×13, 95 = 5×19, 99 = 9×11।"
    ),
    q$1(
      "A is above B, and C is above A. Who is topmost?",
      "A, B के ऊपर है और C, A के ऊपर है। सबसे ऊपर कौन है?",
      ["A", "B", "C", "D"],
      2,
      "MAT · Ordering",
      "C is above A which is above B → C is topmost.",
      "C, A के ऊपर और A, B के ऊपर → C सबसे ऊपर है।"
    ),
    // ================= Arithmetic (20) =================
    q$1(
      "What is 3/4 of 60?",
      "60 का 3/4 कितना है?",
      ["40", "45", "50", "48"],
      1,
      "Arithmetic · Fraction",
      "60 ÷ 4 = 15; 15 × 3 = 45.",
      "60 ÷ 4 = 15; 15 × 3 = 45।"
    ),
    q$1(
      "What is 0.25 × 8?",
      "0.25 × 8 कितना है?",
      ["1.5", "2", "2.5", "3"],
      1,
      "Arithmetic · Decimal",
      "0.25 = 1/4; 8 ÷ 4 = 2.",
      "0.25 = 1/4; 8 ÷ 4 = 2।"
    ),
    q$1(
      "Find the average of 5, 10 and 15.",
      "5, 10 और 15 का औसत निकालें।",
      ["8", "10", "12", "15"],
      1,
      "Arithmetic · Average",
      "(5+10+15) ÷ 3 = 30 ÷ 3 = 10.",
      "(5+10+15) ÷ 3 = 30 ÷ 3 = 10।"
    ),
    q$1(
      "An item costs Rs 100 and is sold for Rs 120. Profit percent?",
      "एक वस्तु 100 रुपये की है और 120 रुपये में बिकी। लाभ प्रतिशत?",
      ["10%", "20%", "25%", "15%"],
      1,
      "Arithmetic · Profit",
      "Profit 20 on 100 → 20%.",
      "100 पर लाभ 20 → 20%।"
    ),
    q$1(
      "Find the LCM of 6 and 8.",
      "6 और 8 का लघुत्तम समापवर्त्य (LCM) निकालें।",
      ["12", "24", "48", "16"],
      1,
      "Arithmetic · LCM",
      "Multiples of 8: 8, 16, 24 → 24 is the first common one.",
      "8 के गुणज: 8, 16, 24 → पहला साझा 24।"
    ),
    q$1(
      "Find the HCF of 12 and 18.",
      "12 और 18 का महत्तम समापवर्तक (HCF) निकालें।",
      ["2", "3", "6", "12"],
      2,
      "Arithmetic · HCF",
      "Factors common: 1, 2, 3, 6 → greatest is 6.",
      "साझा गुणनखंड: 1, 2, 3, 6 → सबसे बड़ा 6।"
    ),
    q$1(
      "Simple interest on Rs 1000 at 5% for 2 years?",
      "1000 रुपये पर 5% से 2 वर्ष का साधारण ब्याज?",
      ["50", "100", "150", "200"],
      1,
      "Arithmetic · Interest",
      "SI = P×R×T/100 = 1000×5×2/100 = 100.",
      "SI = P×R×T/100 = 1000×5×2/100 = 100।"
    ),
    q$1(
      "What is 1/2 + 1/4?",
      "1/2 + 1/4 कितना है?",
      ["2/6", "3/4", "1/6", "2/4"],
      1,
      "Arithmetic · Fraction",
      "Common denominator: 2/4 + 1/4 = 3/4.",
      "हर समान करें: 2/4 + 1/4 = 3/4।"
    ),
    q$1(
      "A train covers 60 km in 2 hours. Its speed?",
      "एक रेलगाड़ी 2 घंटे में 60 किमी चलती है। उसकी चाल?",
      ["20 km/h", "30 km/h", "40 km/h", "60 km/h"],
      1,
      "Arithmetic · Speed",
      "Speed = distance ÷ time = 60 ÷ 2 = 30 km/h.",
      "चाल = दूरी ÷ समय = 60 ÷ 2 = 30 किमी/घंटा।"
    ),
    q$1(
      "Perimeter of a rectangle of sides 5 cm and 3 cm?",
      "5 सेमी और 3 सेमी भुजाओं वाले आयत का परिमाप?",
      ["8 cm", "15 cm", "16 cm", "30 cm"],
      2,
      "Arithmetic · Geometry",
      "2 × (5 + 3) = 16 cm.",
      "2 × (5 + 3) = 16 सेमी।"
    ),
    q$1(
      "Area of a square of side 7 cm?",
      "7 सेमी भुजा वाले वर्ग का क्षेत्रफल?",
      ["14 sq cm", "28 sq cm", "49 sq cm", "21 sq cm"],
      2,
      "Arithmetic · Geometry",
      "Area = side × side = 7 × 7 = 49 sq cm.",
      "क्षेत्रफल = भुजा × भुजा = 7 × 7 = 49 वर्ग सेमी।"
    ),
    q$1(
      "What is 15% of 200?",
      "200 का 15% कितना है?",
      ["20", "30", "25", "35"],
      1,
      "Arithmetic · Percentage",
      "200 × 15/100 = 30.",
      "200 × 15/100 = 30।"
    ),
    q$1(
      "Rs 50 is shared in the ratio 3:2. What is the smaller share?",
      "50 रुपये 3:2 अनुपात में बाँटे जाएँ। छोटा हिस्सा कितना?",
      ["30", "20", "25", "15"],
      1,
      "Arithmetic · Ratio",
      "Total parts 5 → one part 10 → smaller share 2 × 10 = 20.",
      "कुल भाग 5 → एक भाग 10 → छोटा हिस्सा 2 × 10 = 20।"
    ),
    q$1(
      "A man finishes a job in 2 days. What part of the job does he do in 1 day?",
      "एक आदमी काम 2 दिन में पूरा करता है। 1 दिन में काम का कितना भाग करेगा?",
      ["1/4", "1/2", "1/3", "2"],
      1,
      "Arithmetic · Work",
      "The whole job is 1; in 1 of 2 days he does 1/2.",
      "कुल काम 1; 2 में से 1 दिन में 1/2 भाग।"
    ),
    q$1(
      "5 pens cost Rs 40. What do 8 pens cost?",
      "5 पेन 40 रुपये के हैं। 8 पेन कितने के होंगे?",
      ["56", "64", "72", "60"],
      1,
      "Arithmetic · Unitary",
      "One pen = 8 → 8 pens = 64.",
      "एक पेन = 8 → 8 पेन = 64।"
    ),
    q$1(
      "What is (−5) + 8?",
      "(−5) + 8 कितना है?",
      ["−13", "3", "−3", "13"],
      1,
      "Arithmetic · Integers",
      "Moving 8 steps right from −5 lands on 3.",
      "−5 से 8 कदम दाएँ → 3।"
    ),
    q$1(
      "Write 3/8 as a decimal.",
      "3/8 को दशमलव में लिखें।",
      ["0.35", "0.375", "0.38", "0.325"],
      1,
      "Arithmetic · Decimal",
      "3 ÷ 8 = 0.375.",
      "3 ÷ 8 = 0.375।"
    ),
    q$1(
      "Round 4567 to the nearest hundred.",
      "4567 को निकटतम सौ तक पूर्णांकित करें।",
      ["4500", "4600", "4570", "4000"],
      1,
      "Arithmetic · Rounding",
      "67 is nearer to 100 → 4600.",
      "67, 100 के निकट है → 4600।"
    ),
    q$1(
      "How long is it from 2:30 to 4:15?",
      "2:30 से 4:15 तक कितना समय है?",
      ["1 h 30 m", "1 h 45 m", "2 h 15 m", "2 h 45 m"],
      1,
      "Arithmetic · Time",
      "2:30 → 3:30 is 1 h; 3:30 → 4:15 is 45 m → 1 h 45 m.",
      "2:30 → 3:30 एक घंटा; 3:30 → 4:15 45 मिनट → 1 घंटा 45 मिनट।"
    ),
    q$1(
      "Square root of 144?",
      "144 का वर्गमूल?",
      ["11", "12", "13", "14"],
      1,
      "Arithmetic · Square Root",
      "12 × 12 = 144.",
      "12 × 12 = 144।"
    ),
    // ================= Language (20) =================
    q$1(
      "Synonym (पर्यायवाची) of सूर्य:",
      "सूर्य का पर्यायवाची:",
      ["चाँद", "रवि", "तारा", "आकाश"],
      1,
      "Language · Hindi",
      "रवि, दिनकर, भानु are synonyms of सूर्य; चाँद is the moon.",
      "रवि, दिनकर, भानु सूर्य के पर्यायवाची हैं; चाँद चंद्रमा है।"
    ),
    q$1(
      "Antonym (विलोम) of दिन:",
      "दिन का विलोम:",
      ["सुबह", "रात", "दोपहर", "शाम"],
      1,
      "Language · Hindi",
      "दिन (day) ↔ रात (night).",
      "दिन का उल्टा रात है।"
    ),
    q$1(
      "Meaning of the idiom आँखों का तारा:",
      "मुहावरे आँखों का तारा का अर्थ:",
      ["बहुत दूर", "बहुत प्यारा", "आँख में दर्द", "नींद आना"],
      1,
      "Language · Hindi",
      "आँखों का तारा = very dear (बहुत प्यारा).",
      "आँखों का तारा = बहुत प्यारा।"
    ),
    q$1(
      "One word for सप्ताह में एक बार होने वाला:",
      "सप्ताह में एक बार होने वाले के लिए एक शब्द:",
      ["दैनिक", "साप्ताहिक", "मासिक", "वार्षिक"],
      1,
      "Language · Hindi",
      "सप्ताह में एक बार = साप्ताहिक (weekly).",
      "सप्ताह में एक बार = साप्ताहिक।"
    ),
    q$1(
      "Join by sandhi: सूर्य + उदय = ?",
      "संधि कीजिए: सूर्य + उदय = ?",
      ["सूर्योदय", "सूर्यउदय", "सूर्यौदय", "सूर्यादय"],
      0,
      "Language · Hindi",
      "अ + उ = ओ (गुण संधि) → सूर्योदय.",
      "अ + उ = ओ (गुण संधि) → सूर्योदय।"
    ),
    q$1(
      "Gender (लिंग) of पुस्तक:",
      "पुस्तक का लिंग:",
      ["पुल्लिंग", "स्त्रीलिंग", "नपुंसकलिंग", "उभयलिंग"],
      1,
      "Language · Hindi",
      "पुस्तक is feminine (स्त्रीलिंग).",
      "पुस्तक स्त्रीलिंग है।"
    ),
    q$1(
      "Plural (बहुवचन) of बच्चा:",
      "बच्चा का बहुवचन:",
      ["बच्चों", "बच्चे", "बच्चा", "बच्चियाँ"],
      1,
      "Language · Hindi",
      "बच्चा → बच्चे.",
      "बच्चा का बहुवचन बच्चे है।"
    ),
    q$1(
      "Tense of वह जा रहा है:",
      "वह जा रहा है — यह कौन-सा काल है?",
      ["भूतकाल", "वर्तमान काल", "भविष्य काल", "पूर्ण काल"],
      1,
      "Language · Hindi",
      "रहा है shows an ongoing action now → present continuous.",
      "रहा है वर्तमान में चल रही क्रिया दिखाता है।"
    ),
    q$1(
      "Correct spelling:",
      "शुद्ध वर्तनी कौन-सी है?",
      ["परीक्षा", "परिक्षा", "परीक्ष्या", "पारीक्षा"],
      0,
      "Language · Hindi",
      "Correct spelling is परीक्षा.",
      "शुद्ध वर्तनी परीक्षा है।"
    ),
    q$1(
      "Idiom meaning of नौ दो ग्यारह होना:",
      "मुहावरे नौ दो ग्यारह होना का अर्थ:",
      ["जीतना", "भाग जाना", "सो जाना", "गिनना"],
      1,
      "Language · Hindi",
      "नौ दो ग्यारह होना = to run away (भाग जाना).",
      "नौ दो ग्यारह होना = भाग जाना।"
    ),
    q$1(
      "Synonym of brave:",
      "brave का पर्यायवाची:",
      ["coward", "courageous", "weak", "lazy"],
      1,
      "Language · English",
      "Brave = courageous.",
      "Brave का अर्थ courageous है।"
    ),
    q$1(
      "Antonym of ancient:",
      "ancient का विलोम:",
      ["old", "modern", "antique", "past"],
      1,
      "Language · English",
      "Ancient (पुराना) ↔ modern (आधुनिक).",
      "Ancient (पुराना) का उल्टा modern (आधुनिक) है।"
    ),
    q$1(
      "She ___ to school every day.",
      "She ___ to school every day.",
      ["go", "goes", "going", "gone"],
      1,
      "Language · English",
      "Third person singular in simple present takes goes.",
      "प्रथम पुरुष एकवचन में goes आता है।"
    ),
    q$1(
      "He is ___ honest man.",
      "He is ___ honest man.",
      ["a", "an", "the", "no article"],
      1,
      "Language · English",
      "h in honest is silent, so the word starts with a vowel sound → an.",
      "honest में h मौन है, इसलिए स्वर ध्वनि से शुरुआत → an।"
    ),
    q$1(
      "Plural of child:",
      "child का बहुवचन:",
      ["childs", "children", "childes", "childrens"],
      1,
      "Language · English",
      "Irregular plural: child → children.",
      "अनियमित बहुवचन: child → children।"
    ),
    q$1(
      "Past tense of go:",
      "go का भूतकाल:",
      ["goed", "gone", "went", "going"],
      2,
      "Language · English",
      "go → went (gone is the past participle).",
      "go → went (gone कृदंत है)।"
    ),
    q$1(
      "The book is ___ the table.",
      "The book is ___ the table.",
      ["in", "on", "at", "under"],
      1,
      "Language · English",
      "On the table = surface par.",
      "On the table = मेज़ की सतह पर।"
    ),
    q$1(
      "Which sentence is correct?",
      "कौन-सा वाक्य शुद्ध है?",
      ["She don’t know.", "She doesn’t know.", "She not know.", "She not knows."],
      1,
      "Language · English",
      "Third person singular she takes does: she doesn’t know.",
      "प्रथम पुरुष एकवचन she के साथ does: she doesn’t know।"
    ),
    q$1(
      "Read: Mohan lives in a village. He gets up early and helps his father in the field. Where does Mohan live?",
      "पढ़ें: मोहन गाँव में रहता है। वह सुबह जल्दी उठता है और खेत में पिता की मदद करता है। मोहन कहाँ रहता है?",
      ["city", "village", "town", "hill"],
      1,
      "Language · Reading",
      "The first line says he lives in a village.",
      "पहली पंक्ति कहती है कि वह गाँव में रहता है।"
    ),
    q$1(
      "One word for a person who writes books:",
      "पुस्तकें लिखने वाले के लिए एक शब्द:",
      ["actor", "author", "artist", "architect"],
      1,
      "Language · English",
      "A person who writes books is an author.",
      "पुस्तकें लिखने वाला author कहलाता है।"
    )
  ];
