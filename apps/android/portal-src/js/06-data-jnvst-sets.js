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
  const JNVST_SET_9 = [
    // ================= Mathematics (35) =================
    q$1(
      "Which of these is a rational number?",
      "इनमें से कौन परिमेय संख्या है?",
      ["√2", "3/4", "π", "√5"],
      1,
      "Maths · Rational Numbers",
      "3/4 is of the form p/q, so it is rational; the others are irrational.",
      "3/4 p/q रूप में है इसलिए परिमेय है; बाकी अपरिमेय हैं।"
    ),
    q$1(
      "The additive inverse of −7 is:",
      "−7 का योज्य प्रतिलोम:",
      ["7", "−7", "1/7", "0"],
      0,
      "Maths · Rational Numbers",
      "A number + its additive inverse = 0 → −7 + 7 = 0.",
      "संख्या + योज्य प्रतिलोम = 0 → −7 + 7 = 0।"
    ),
    q$1(
      "√2025 = ?",
      "√2025 = ?",
      ["45", "55", "35", "65"],
      0,
      "Maths · Square Roots",
      "45 × 45 = 2025.",
      "45 × 45 = 2025।"
    ),
    q$1(
      "What is the cube of 6?",
      "6 का घन क्या है?",
      ["36", "216", "144", "18"],
      1,
      "Maths · Cubes",
      "6 × 6 × 6 = 216.",
      "6 × 6 × 6 = 216।"
    ),
    q$1(
      "What is the smallest number by which 108 should be multiplied to make it a perfect cube?",
      "108 को पूर्ण घन बनाने के लिए किस सबसे छोटी संख्या से गुणा करें?",
      ["2", "3", "6", "4"],
      0,
      "Maths · Cube Roots",
      "108 = 2² × 3³; one more 2 makes 2³×3³ = 216 = 6³ → multiply by 2.",
      "108 = 2² × 3³; एक और 2 देने पर 2³×3³ = 216 = 6³ → 2 से गुणा।"
    ),
    q$1(
      "2³ × 2⁴ = ?",
      "2³ × 2⁴ = ?",
      ["2⁷", "2¹²", "4⁷", "2⁶"],
      0,
      "Maths · Exponents",
      "Same base: add powers 3 + 4 = 7.",
      "एक ही आधार: घात जोड़ें 3 + 4 = 7।"
    ),
    q$1(
      "(5²)³ = ?",
      "(5²)³ = ?",
      ["5⁵", "5⁶", "5⁸", "25⁶"],
      1,
      "Maths · Exponents",
      "Power of a power: multiply 2 × 3 = 6.",
      "घात की घात: 2 × 3 = 6 गुणा।"
    ),
    q$1(
      "If 12 workers build a wall in 10 days, 6 workers will take:",
      "यदि 12 मजदूर 10 दिन में दीवार बनाते हैं, तो 6 मजदूर लेंगे:",
      ["5 days", "20 days", "10 days", "15 days"],
      1,
      "Maths · Inverse Proportion",
      "Half workers → double time = 20 days.",
      "आधे मजदूर → दोगुना समय = 20 दिन।"
    ),
    q$1(
      "A car travels 150 km in 3 hours. How far in 8 hours at the same speed?",
      "कार 3 घंटे में 150 किमी चलती है। उसी चाल से 8 घंटे में कितनी दूर?",
      ["300 km", "400 km", "350 km", "450 km"],
      1,
      "Maths · Direct Proportion",
      "Speed 50 km/h → 8 × 50 = 400 km.",
      "चाल 50 किमी/घंटा → 8 × 50 = 400 किमी।"
    ),
    q$1(
      "A shirt marked ₹800 is sold at 15% discount. Selling price?",
      "₹800 का शर्ट 15% छूट पर बिका। विक्रय मूल्य?",
      ["₹680", "₹720", "₹700", "₹650"],
      0,
      "Maths · Discount",
      "800 × 15/100 = 120 → 800 − 120 = 680.",
      "800 × 15/100 = 120 → 800 − 120 = 680।"
    ),
    q$1(
      "Simple interest on ₹2000 at 6% for 2 years:",
      "₹2000 पर 6% से 2 वर्ष का साधारण ब्याज:",
      ["₹120", "₹240", "₹360", "₹200"],
      1,
      "Maths · Simple Interest",
      "2000 × 6 × 2 / 100 = 240.",
      "2000 × 6 × 2 / 100 = 240।"
    ),
    q$1(
      "Compound interest on ₹1000 at 10% for 2 years:",
      "₹1000 पर 10% से 2 वर्ष का चक्रवृद्धि ब्याज:",
      ["₹200", "₹210", "₹220", "₹100"],
      1,
      "Maths · Compound Interest",
      "1000(1.1)² − 1000 = 1210 − 1000 = 210.",
      "1000(1.1)² − 1000 = 1210 − 1000 = 210।"
    ),
    q$1(
      "If 8 pens cost ₹120, then 5 pens cost:",
      "यदि 8 पेन ₹120 के हैं, तो 5 पेन के:",
      ["₹75", "₹80", "₹65", "₹70"],
      0,
      "Maths · Unitary Method",
      "One pen = 15 → 5 × 15 = 75.",
      "एक पेन = 15 → 5 × 15 = 75।"
    ),
    q$1(
      "What is 20% of 250?",
      "250 का 20%?",
      ["40", "50", "60", "25"],
      1,
      "Maths · Percentage",
      "250 × 20/100 = 50.",
      "250 × 20/100 = 50।"
    ),
    q$1(
      "(x + 3)(x + 4) = ?",
      "(x + 3)(x + 4) = ?",
      ["x² + 7x + 12", "x² + 12x + 7", "x² + 7x + 7", "x² + 12"],
      0,
      "Maths · Identities",
      "x² + (3+4)x + 3×4 = x² + 7x + 12.",
      "x² + (3+4)x + 3×4 = x² + 7x + 12।"
    ),
    q$1(
      "(a + b)² − (a − b)² = ?",
      "(a + b)² − (a − b)² = ?",
      ["2ab", "4ab", "a² + b²", "2a²"],
      1,
      "Maths · Identities",
      "(a²+2ab+b²) − (a²−2ab+b²) = 4ab.",
      "(a²+2ab+b²) − (a²−2ab+b²) = 4ab।"
    ),
    q$1(
      "Factorise: x² − 9",
      "गुणनखंड करें: x² − 9",
      ["(x + 3)(x + 3)", "(x − 3)(x − 3)", "(x + 3)(x − 3)", "x(x − 3)"],
      2,
      "Maths · Factorisation",
      "a² − b² = (a + b)(a − b) → (x + 3)(x − 3).",
      "a² − b² = (a + b)(a − b) → (x + 3)(x − 3)।"
    ),
    q$1(
      "Solve: 3x + 6 = 15",
      "हल करें: 3x + 6 = 15",
      ["x = 3", "x = 7", "x = 2", "x = 9"],
      0,
      "Maths · Linear Equations",
      "3x = 9 → x = 3.",
      "3x = 9 → x = 3।"
    ),
    q$1(
      "The sum of the interior angles of a quadrilateral is:",
      "चतुर्भुज के अंतः कोणों का योग:",
      ["180°", "270°", "360°", "540°"],
      2,
      "Maths · Quadrilaterals",
      "(4 − 2) × 180° = 360°.",
      "(4 − 2) × 180° = 360°।"
    ),
    q$1(
      "Each angle of a rectangle is:",
      "आयत का प्रत्येक कोण है:",
      ["60°", "90°", "120°", "45°"],
      1,
      "Maths · Quadrilaterals",
      "A rectangle has four right angles of 90°.",
      "आयत के चारों कोण 90° के होते हैं।"
    ),
    q$1(
      "Diagonals of a rhombus bisect each other at:",
      "समचतुर्भुज के विकर्ण एक-दूसरे को काटते हैं:",
      ["45°", "90°", "60°", "30°"],
      1,
      "Maths · Quadrilaterals",
      "The diagonals of a rhombus are perpendicular to each other (90°).",
      "समचतुर्भुज के विकर्ण परस्पर लंबवत (90°) होते हैं।"
    ),
    q$1(
      "Area of a trapezium with parallel sides 6 cm, 4 cm and height 5 cm:",
      "समांतर भुजाएँ 6 सेमी, 4 सेमी व ऊँचाई 5 सेमी के समलंब का क्षेत्रफल:",
      ["25 sq cm", "50 sq cm", "30 sq cm", "20 sq cm"],
      0,
      "Maths · Mensuration",
      "½ × (6 + 4) × 5 = 25 sq cm.",
      "½ × (6 + 4) × 5 = 25 वर्ग सेमी।"
    ),
    q$1(
      "Area of a circle of radius 7 cm (π = 22/7):",
      "त्रिज्या 7 सेमी वाले वृत्त का क्षेत्रफल (π = 22/7):",
      ["154 sq cm", "44 sq cm", "44 cm", "308 sq cm"],
      0,
      "Maths · Mensuration",
      "πr² = 22/7 × 49 = 154 sq cm.",
      "πr² = 22/7 × 49 = 154 वर्ग सेमी।"
    ),
    q$1(
      "Volume of a cube of side 4 cm:",
      "भुजा 4 सेमी वाले घन का आयतन:",
      ["16 cu cm", "64 cu cm", "48 cu cm", "12 cu cm"],
      1,
      "Maths · Mensuration",
      "side³ = 4 × 4 × 4 = 64 cu cm.",
      "भुजा³ = 4 × 4 × 4 = 64 घन सेमी।"
    ),
    q$1(
      "Surface area of a cube of side 3 cm:",
      "भुजा 3 सेमी वाले घन का पृष्ठीय क्षेत्रफल:",
      ["27 sq cm", "54 sq cm", "36 sq cm", "9 sq cm"],
      1,
      "Maths · Mensuration",
      "6a² = 6 × 9 = 54 sq cm.",
      "6a² = 6 × 9 = 54 वर्ग सेमी।"
    ),
    q$1(
      "Volume of a cylinder with r = 2 cm, h = 10 cm (π = 3.14):",
      "r = 2 सेमी, h = 10 सेमी वाले बेलन का आयतन (π = 3.14):",
      ["125.6 cu cm", "62.8 cu cm", "40 cu cm", "12.56 cu cm"],
      0,
      "Maths · Mensuration",
      "πr²h = 3.14 × 4 × 10 = 125.6 cu cm.",
      "πr²h = 3.14 × 4 × 10 = 125.6 घन सेमी।"
    ),
    q$1(
      "The mean of 4, 8, 6, 10 is:",
      "4, 8, 6, 10 का माध्य:",
      ["7", "8", "6", "9"],
      0,
      "Maths · Data Handling",
      "(4+8+6+10)/4 = 28/4 = 7.",
      "(4+8+6+10)/4 = 28/4 = 7।"
    ),
    q$1(
      "Probability of getting a head on tossing a coin once:",
      "एक सिक्का उछालने पर चित आने की प्रायिकता:",
      ["1", "1/2", "1/4", "0"],
      1,
      "Maths · Probability",
      "One favourable outcome out of two → 1/2.",
      "दो में से एक अनुकूल परिणाम → 1/2।"
    ),
    q$1(
      "In a pie chart of 360°, a sector of 90° shows what fraction?",
      "360° के पाई चार्ट में 90° का क्षेत्र कौन-सा भाग दर्शाता है?",
      ["1/2", "1/4", "1/3", "1/5"],
      1,
      "Maths · Data Handling",
      "90/360 = 1/4.",
      "90/360 = 1/4।"
    ),
    q$1(
      "The median of 3, 9, 5, 7, 11 is:",
      "3, 9, 5, 7, 11 की माध्यिका:",
      ["5", "7", "9", "6"],
      1,
      "Maths · Data Handling",
      "Ordered: 3, 5, 7, 9, 11 → middle is 7.",
      "क्रम में: 3, 5, 7, 9, 11 → बीच में 7।"
    ),
    q$1(
      "If x + 5 = 12, then 2x = ?",
      "यदि x + 5 = 12, तो 2x = ?",
      ["7", "14", "24", "12"],
      1,
      "Maths · Linear Equations",
      "x = 7 → 2x = 14.",
      "x = 7 → 2x = 14।"
    ),
    q$1(
      "Which of these is a perfect square?",
      "इनमें से कौन पूर्ण वर्ग है?",
      ["150", "169", "180", "200"],
      1,
      "Maths · Squares",
      "13² = 169.",
      "13² = 169।"
    ),
    q$1(
      "45% as a fraction in simplest form:",
      "45% को सरलतम भिन्न में:",
      ["9/20", "45/10", "4/5", "9/10"],
      0,
      "Maths · Percentage",
      "45/100 = 9/20.",
      "45/100 = 9/20।"
    ),
    q$1(
      "The perimeter of a rectangle is 30 cm and length 9 cm. Its breadth is:",
      "आयत का परिमाप 30 सेमी और लंबाई 9 सेमी। चौड़ाई:",
      ["6 cm", "7 cm", "5 cm", "8 cm"],
      0,
      "Maths · Mensuration",
      "2(9 + b) = 30 → 9 + b = 15 → b = 6.",
      "2(9 + b) = 30 → 9 + b = 15 → b = 6।"
    ),
    q$1(
      "A sum doubles itself in 8 years at simple interest. The rate is:",
      "साधारण ब्याज से कोई धन 8 वर्ष में दुगुना होता है। दर:",
      ["12.5%", "10%", "15%", "8%"],
      0,
      "Maths · Simple Interest",
      "SI = P in 8 years → P×R×8/100 = P → R = 12.5%.",
      "8 वर्ष में SI = P → P×R×8/100 = P → R = 12.5%।"
    ),
    // ================= General Science (35) =================
    q$1(
      "Which of these is a kharif crop?",
      "इनमें से कौन खरीफ फसल है?",
      ["Wheat", "Paddy", "Mustard", "Gram"],
      1,
      "Science · Agriculture",
      "Paddy is sown in the rainy season (kharif); wheat, mustard and gram are rabi.",
      "धान वर्षा ऋतु (खरीफ) में बोया जाता है; गेहूँ, सरसों, चना रबी हैं।"
    ),
    q$1(
      "Which microorganism is used to make curd?",
      "दही बनाने में कौन सूक्ष्मजीव प्रयोग होता है?",
      ["Virus", "Lactobacillus bacteria", "Yeast", "Protozoa"],
      1,
      "Science · Microorganisms",
      "Lactobacillus bacteria convert milk into curd.",
      "लैक्टोबैसिलस जीवाणु दूध को दही में बदलते हैं।"
    ),
    q$1(
      "Malaria is caused by:",
      "मलेरिया का कारण:",
      ["Bacteria", "Protozoa (Plasmodium)", "Virus", "Fungus"],
      1,
      "Science · Microorganisms",
      "Plasmodium protozoa, spread by the female Anopheles mosquito.",
      "प्लाज्मोडियम प्रोटोज़ोआ, जो एनोफ़िलीज़ मादा मच्छर से फैलता है।"
    ),
    q$1(
      "Which is a synthetic fibre?",
      "कौन संश्लेषित रेशा है?",
      ["Cotton", "Jute", "Nylon", "Silk"],
      2,
      "Science · Fibres",
      "Nylon is man-made; cotton, jute and silk are natural.",
      "नायलॉन कृत्रिम है; कपास, जूट, रेशम प्राकृतिक।"
    ),
    q$1(
      "Which is a non-metal?",
      "कौन अधातु है?",
      ["Iron", "Sulphur", "Copper", "Aluminium"],
      1,
      "Science · Materials",
      "Sulphur is a non-metal; the others are metals.",
      "गंधक अधातु है; बाकी धातुएँ हैं।"
    ),
    q$1(
      "Which metal is liquid at room temperature?",
      "कौन धातु कक्ष ताप पर द्रव है?",
      ["Mercury", "Sodium", "Lead", "Zinc"],
      0,
      "Science · Materials",
      "Mercury (used in thermometers) is a liquid metal.",
      "पारा (थर्मामीटर में) द्रव धातु है।"
    ),
    q$1(
      "Rusting of iron requires:",
      "लोहे में जंग लगने के लिए आवश्यक है:",
      ["Only air", "Only water", "Air and moisture both", "Neither"],
      2,
      "Science · Materials",
      "Iron rusts when both oxygen (air) and moisture are present.",
      "लोहा तब जंग लगता है जब ऑक्सीजन (हवा) और नमी दोनों हों।"
    ),
    q$1(
      "Coal and petroleum are called:",
      "कोयला और पेट्रोलियम कहलाते हैं:",
      ["Renewable", "Fossil fuels", "Minerals only", "Synthetic"],
      1,
      "Science · Resources",
      "They are fossil fuels formed from dead organic matter over millions of years.",
      "करोड़ों वर्षों में जीव अवशेषों से बने जीवाश्म ईंधन हैं।"
    ),
    q$1(
      "A substance that burns in air is:",
      "जो पदार्थ हवा में जलता है वह:",
      ["Carbon dioxide", "Combustible", "Extinguisher", "Inert"],
      1,
      "Science · Combustion",
      "Combustible substances burn; CO2 and inert gases do not.",
      "दहनशील पदार्थ जलते हैं; CO2 और अक्रिय गैसें नहीं।"
    ),
    q$1(
      "The lowest temperature at which a substance catches fire is called:",
      "जिस न्यूनतम ताप पर पदार्थ में आग पकड़ती है उसे कहते हैं:",
      ["Melting point", "Ignition temperature", "Boiling point", "Freezing point"],
      1,
      "Science · Combustion",
      "Ignition temperature is the minimum temperature of catching fire.",
      "प्रज्वलन तापमान जलने का न्यूनतम तापमान है।"
    ),
    q$1(
      "Water is used to extinguish fire because:",
      "आग बुझाने के लिए जल प्रयोग होता है क्योंकि:",
      ["It burns", "It cools and cuts off air", "It adds oxygen", "It increases heat"],
      1,
      "Science · Combustion",
      "Water lowers temperature and the vapour cuts oxygen supply.",
      "जल तापमान घटाता है और भाप ऑक्सीजन की आपूर्ति रोकती है।"
    ),
    q$1(
      "The functional unit of life is:",
      "जीवन की कार्यात्मक इकाई है:",
      ["Tissue", "Cell", "Organ", "Heart"],
      1,
      "Science · Cell",
      "The cell is the basic functional unit of all living beings.",
      "कोशिका सभी जीवों की मूल कार्यात्मक इकाई है।"
    ),
    q$1(
      "Which part controls all activities of a cell?",
      "कोशिका की सभी क्रियाओं को नियंत्रित करता है:",
      ["Nucleus", "Cell wall", "Vacuole", "Cytoplasm"],
      0,
      "Science · Cell",
      "The nucleus contains genetic material directing cell activity.",
      "केंद्रक में आनुवंशिक पदार्थ होता है जो क्रियाएँ नियंत्रित करता है।"
    ),
    q$1(
      "Animals that give birth to young ones are called:",
      "बच्चे जन्मसे देने वाले जंतु कहलाते हैं:",
      ["Oviparous", "Viviparous", "Asexual", "Hermaphrodite"],
      1,
      "Science · Reproduction",
      "Viviparous animals (humans, cows) give birth; oviparous (birds) lay eggs.",
      "सजीवप्रज (मनुष्य, गाय) बच्चे देते हैं; अंडप्रज (पक्षी) अंडे देते हैं।"
    ),
    q$1(
      "Which is a asexual reproduction method in plants?",
      "पौधों में अलैंगिक प्रजनन की विधि कौन है?",
      ["Pollination", "Vegetative propagation", "Fertilisation", "Germination"],
      1,
      "Science · Reproduction",
      "Vegetative propagation (from stem/cuttings) is asexual.",
      "कायिक प्रवर्धन (तने/कटिंग से) अलैंगिक है।"
    ),
    q$1(
      "Adolescence is the period of:",
      "किशोरावस्था का काल है:",
      ["0–5 years", "6–10 years", "11–19 years", "20–30 years"],
      2,
      "Science · Adolescence",
      "11–19 years is adolescence marked by secondary sexual changes.",
      "11–19 वर्ष किशोरावस्था है जिसमें द्वितीयक लैंगिक लक्षण आते हैं।"
    ),
    q$1(
      "Which hormone is produced by the testes?",
      "वृषण कौन-सा हार्मोन बनाते हैं?",
      ["Insulin", "Testosterone", "Estrogen", "Thyroxine"],
      1,
      "Science · Adolescence",
      "Testosterone controls male secondary sexual characters.",
      "टेस्टोस्टेरॉन पुरुष द्वितीयक लैंगिक लक्षण नियंत्रित करता है।"
    ),
    q$1(
      "Force is measured in:",
      "बल की इकाई है:",
      ["Joule", "Newton", "Watt", "Pascal"],
      1,
      "Science · Force",
      "SI unit of force is the newton (N).",
      "बल की SI इकाई न्यूटन (N) है।"
    ),
    q$1(
      "The force that opposes motion between two surfaces is:",
      "दो सतहों के बीच गति का विरोध करने वाला बल:",
      ["Gravity", "Friction", "Magnetic", "Electrostatic"],
      1,
      "Science · Friction",
      "Friction acts opposite to relative motion.",
      "घर्षण सापेक्ष गति की विपरीत दिशा में लगता है।"
    ),
    q$1(
      "Friction can be reduced by:",
      "घर्षण कम किया जा सकता है:",
      ["Making surfaces rough", "Using lubricants", "Increasing weight", "Pressing harder"],
      1,
      "Science · Friction",
      "Lubricants form a layer reducing friction between surfaces.",
      "स्नेहक परत बनाकर सतहों के बीच घर्षण घटाते हैं।"
    ),
    q$1(
      "Sound cannot travel through:",
      "ध्वनि नहीं जा सकती:",
      ["Solids", "Liquids", "Gases", "Vacuum"],
      3,
      "Science · Sound",
      "Sound needs a medium; there is no medium in a vacuum.",
      "ध्वनि को माध्यम चाहिए; निर्वात में माध्यम नहीं होता।"
    ),
    q$1(
      "The frequency of vibration is measured in:",
      "कंपन की आवृत्ति की इकाई:",
      ["Metre", "Hertz", "Newton", "Second"],
      1,
      "Science · Sound",
      "One vibration per second is one hertz (Hz).",
      "प्रति सेकंड एक कंपन = एक हर्ट्ज़ (Hz)।"
    ),
    q$1(
      "In a cell, the terminal which is the positive electrode is:",
      "सेल का धनात्मक ध्रुव:",
      ["Zinc", "Copper", "Carbon", "Iron"],
      1,
      "Science · Electric Current",
      "The copper rod is the positive terminal; zinc is negative.",
      "ताँबे की छड़ धनात्मक टर्मिनल है; ज़िंक ऋणात्मक।"
    ),
    q$1(
      "Adding salt to water makes it:",
      "जल में नमक डालने से वह:",
      ["A worse conductor", "A better conductor", "An insulator", "unchanged"],
      1,
      "Science · Electric Current",
      "Salt water conducts electricity better (used in electrolysis).",
      "खारा जल विद्युत का बेहतर चालक है (विद्युत अपघटन में)।"
    ),
    q$1(
      "The law of reflection says the angle of incidence is:",
      "परावर्तन के नियमानुसार आपतन कोण:",
      ["Greater than reflection angle", "Equal to the angle of reflection", "Double of reflection angle", "Unrelated"],
      1,
      "Science · Light",
      "Angle of incidence = angle of reflection.",
      "आपतन कोण = परावर्तन कोण।"
    ),
    q$1(
      "An image in a plane mirror is:",
      "समतल दर्पण में प्रतिबिंब होता है:",
      ["Real and inverted", "Virtual and erect", "Real and erect", "Virtual and inverted"],
      1,
      "Science · Light",
      "A plane mirror forms a virtual, erect image of the same size.",
      "समतल दर्पण आभासी, सीधा, समान आकार का प्रतिबिंब बनाता है।"
    ),
    q$1(
      "Which mirror is used in vehicle headlights?",
      "वाहन हेडलाइट में कौन दर्पण होता है?",
      ["Concave", "Convex", "Plane", "None"],
      0,
      "Science · Light",
      "A concave reflector focuses light into a strong beam.",
      "अवतल परावर्तक प्रकाश को तेज़ किरणपुंज में केंद्रित करता है।"
    ),
    q$1(
      "The sun appears to rise in the east due to:",
      "सूर्य पूर्व में उगता दिखता है क्योंकि:",
      ["The sun moves west", "Earth rotates west to east", "Earth revolves around sun", "Moon pulls the sun"],
      1,
      "Science · Earth Rotation",
      "The Earth rotates from west to east making celestial objects appear to rise in the east.",
      "पृथ्वी पश्चिम से पूर्व घूमती है इसलिए खगोलीय पिंड पूर्व में उगते दिखते हैं।"
    ),
    q$1(
      "Our solar system has how many planets?",
      "हमारे सौर मंडल में कितने ग्रह हैं?",
      ["7", "8", "9", "10"],
      1,
      "Science · Solar System",
      "Eight planets: Mercury to Neptune (Pluto was reclassified in 2006).",
      "आठ ग्रह: बुध से वरुण तक (प्लूटो को 2006 में पुनर्वर्गीकृत किया)।"
    ),
    q$1(
      "The natural satellite of the Earth is:",
      "पृथ्वी का प्राकृतिक उपग्रह:",
      ["Sun", "Moon", "Mars", "Venus"],
      1,
      "Science · Solar System",
      "The Moon revolves around the Earth.",
      "चंद्रमा पृथ्वी की परिक्रमा करता है।"
    ),
    q$1(
      "Which is a greenhouse gas?",
      "कौन ग्रीनहाउस गैस है?",
      ["Oxygen", "Nitrogen", "Carbon dioxide", "Argon"],
      2,
      "Science · Environment",
      "CO2 traps heat causing global warming.",
      "CO2 ऊष्मा रोककर भूमंडलीय ऊष्मन करती है।"
    ),
    q$1(
      "Deforestation leads to:",
      "वन कटाई से होता है:",
      ["More rainfall", "Soil erosion", "More oxygen", "Cooler climate"],
      1,
      "Science · Environment",
      "Without tree roots the top soil washes away.",
      "वृक्ष जड़ों के बिना ऊपरी मिट्टी बह जाती है।"
    ),
    q$1(
      "A plastic is a:",
      "प्लास्टिक है एक:",
      ["Natural fibre", "Polymer", "Metal", "Mineral"],
      1,
      "Science · Materials",
      "Plastic is a polymer, a long chain of molecules.",
      "प्लास्टिक पॉलीमर है, अणुओं की लंबी श्रृंखला।"
    ),
    q$1(
      "Which gas do plants release during photosynthesis?",
      "प्रकाश संश्लेषण में पौधे कौन गैस छोड़ते हैं?",
      ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"],
      1,
      "Science · Plants",
      "Plants take in CO2 and release oxygen in sunlight.",
      "पौधे सूर्य के प्रकाश में CO2 लेकर ऑक्सीजन छोड़ते हैं।"
    ),
    q$1(
      "Which is a biodegradable waste?",
      "कौन जैव-निम्नीकरणीय कचरा है?",
      ["Plastic bag", "Vegetable peels", "Glass", "Aluminium can"],
      1,
      "Science · Environment",
      "Vegetable peels decompose naturally; plastic, glass and metal do not easily.",
      "सब्जी के छिलके प्राकृतिक रूप से सड़ते हैं; प्लास्टिक, काँच, धातु नहीं।"
    ),
    // ================= English (15) =================
    q$1(
      "Read: Trees give us shade, fruit and clean air. Yet they are cut for wood. Choose the best title:",
      "पढ़ें: Trees give us shade, fruit and clean air. Yet they are cut for wood. सर्वोत्तम शीर्षक चुनें:",
      ["Uses of Wood", "Trees: Friends We Must Protect", "Fruit Market", "Clean Air Only"],
      1,
      "English · Comprehension",
      "The passage contrasts trees gifts with their cutting → protection title fits best.",
      "पाठ वृक्षों के लाभ और उनकी कटाई दिखाता है → संरक्षण वाला शीर्षक सर्वोत्तम है।"
    ),
    q$1(
      "Choose the correctly spelt word:",
      "शुद्ध वर्तनी वाला शब्द चुनें:",
      ["Recieve", "Receive", "Receeve", "Recive"],
      1,
      "English · Spelling",
      "Rule: i before e except after c → receive.",
      "नियम: c के बाद e पहले → receive।"
    ),
    q$1(
      "Rearrange to make a sentence: is / the / reading / she / book",
      "वाक्य बनाएँ: is / the / reading / she / book",
      ["She is reading the book.", "Reading she the book is.", "Is she the reading book.", "The book is she reading."],
      0,
      "English · Sentence Structure",
      "Subject + is + verb-ing + object → She is reading the book.",
      "कर्ता + is + क्रिया-ing + कर्म → She is reading the book."
    ),
    q$1(
      "Passive voice of: He wrote a letter.",
      "निष्क्रिय/कर्म वाच्य बनाएँ: He wrote a letter.",
      ["A letter was written by him.", "A letter is written by him.", "He was written a letter.", "A letter wrote him."],
      0,
      "English · Voice",
      "Past simple passive: was/were + past participle → A letter was written by him.",
      "भूतकाल का कर्मवाच्य: was + कृदंत → A letter was written by him."
    ),
    q$1(
      "Comparative and superlative of good:",
      "good का तुलनात्मक और उत्तम रूप:",
      ["Gooder, goodest", "Better, best", "More good, most good", "Best, better"],
      1,
      "English · Degrees",
      "Irregular: good → better → best.",
      "अनियमित: good → better → best।"
    ),
    q$1(
      "She ___ play chess when she was five.",
      "She ___ play chess when she was five.",
      ["can", "could", "may", "must"],
      1,
      "English · Modals",
      "Past ability → could.",
      "भूतकाल की योग्यता → could।"
    ),
    q$1(
      "He is good ___ mathematics.",
      "He is good ___ mathematics.",
      ["in", "at", "on", "with"],
      1,
      "English · Prepositions",
      "Good at a skill/subject is the correct collocation.",
      "कौशल/विषय के लिए good at सही है।"
    ),
    q$1(
      "She ___ (read) since morning.",
      "She ___ (read) since morning.",
      ["reads", "has been reading", "is reading", "read"],
      1,
      "English · Tenses",
      "Since morning → present perfect continuous: has been reading.",
      "Since morning → present perfect continuous: has been reading।"
    ),
    q$1(
      'Reported speech: He said, "I am happy."',
      'अप्रत्यक्ष कथन: He said, "I am happy."',
      ["He said that he was happy.", "He said that I am happy.", "He says he was happy.", "He said he is happy."],
      0,
      "English · Reported Speech",
      "Present becomes past: am → was; I → he.",
      "वर्तमान भूत बनता है: am → was; I → he।"
    ),
    q$1(
      'Plural of "ox":',
      '"ox" का बहुवचन:',
      ["oxes", "oxen", "oxs", "ox"],
      1,
      "English · Nouns",
      "Irregular plural: ox → oxen.",
      "अनियमित बहुवचन: ox → oxen।"
    ),
    q$1(
      'Antonym of "generous":',
      '"generous" का विलोम:',
      ["kind", "miserly", "rich", "noble"],
      1,
      "English · Vocabulary",
      "Generous (उदार) ↔ miserly (कंजूस).",
      "Generous (उदार) का उल्टा miserly (कंजूस)।"
    ),
    q$1(
      "Choose the correct article: I saw ___ elephant in the zoo.",
      "सही articles चुनें: I saw ___ elephant in the zoo.",
      ["a", "an", "the", "no article"],
      1,
      "English · Articles",
      "Elephant starts with a vowel sound → an.",
      "Elephant स्वर ध्वनि से शुरू होता है → an।"
    ),
    q$1(
      "Which word is an adverb? fast / quickly / quick / faster",
      "कौन शब्द क्रिया-विशेषण है? fast / quickly / quick / faster",
      ["fast", "quickly", "quick", "faster"],
      1,
      "English · Parts of Speech",
      "Quickly ends in -ly and describes a verb → adverb.",
      "Quickly -ly पर समाप्त होकर क्रिया बताता है → क्रिया-विशेषण।"
    ),
    q$1(
      "Fill in: Neither Ram nor his friends ___ present.",
      "भरें: Neither Ram nor his friends ___ present.",
      ["is", "are", "was", "has"],
      1,
      "English · Subject-Verb Agreement",
      "With either/or and neither/nor the verb agrees with the nearer subject → friends → are.",
      "Either/or और neither/nor में क्रिया निकट कर्ता के अनुसार → friends → are।"
    ),
    q$1(
      "Read: The library has 5000 books. Students visit it daily. What does the library have?",
      "पढ़ें: The library has 5000 books. Students visit it daily. पुस्तकालय में क्या है?",
      ["5000 books", "500 books", "5000 students", "Nothing"],
      0,
      "English · Comprehension",
      "The first sentence says 5000 books.",
      "पहला वाक्य कहता है 5000 पुस्तकें।"
    ),
    // ================= Hindi (15) =================
    q$1(
      "गद्यांश: सूर्य प्रतिदिन पूर्व से उगता है। इस वाक्य में पूर्व दिशा कौन-सी है?",
      "गद्यांश: सूर्य प्रतिदिन पूर्व से उगता है। इस वाक्य में पूर्व दिशा कौन-सी है?",
      ["पश्चिम", "पूर्व", "उत्तर", "दक्षिण"],
      1,
      "Hindi · गद्यांश",
      "वाक्य में स्पष्ट कहा गया है कि सूर्य पूर्व से उगता है।",
      "वाक्य में स्पष्ट है कि सूर्य पूर्व से उगता है।"
    ),
    q$1(
      "संधि कीजिए: विद्या + आलय = ?",
      "संधि कीजिए: विद्या + आलय = ?",
      ["विद्यालय", "विद्याआलय", "विद्यालयः", "विद्यौलय"],
      0,
      "Hindi · संधि",
      "आ + आ = आ (दीर्घ संधि) → विद्यालय।",
      "आ + आ = आ (दीर्घ संधि) → विद्यालय।"
    ),
    q$1(
      "समास: राजपुत्र = ?",
      "समास विग्रह: राजपुत्र = ?",
      ["राजा का पुत्र", "राजा और पुत्र", "राजा के लिए पुत्र", "राजा ही पुत्र"],
      0,
      "Hindi · समास",
      "राज्ञः पुत्रः → तत्पुरुष समास (षष्ठी)।",
      "राज्ञः पुत्रः → तत्पुरुष समास (षष्ठी)।"
    ),
    q$1(
      "उपसर्ग अलग करें: अनुशासन",
      "उपसर्ग अलग करें: अनुशासन",
      ["अनु + शासन", "अ + नुशासन", "अनुश + आसन", "अन + उशासन"],
      0,
      "Hindi · उपसर्ग-प्रत्यय",
      "अनु उपसर्ग + शासन मूल शब्द।",
      "अनु उपसर्ग + शासन मूल शब्द।"
    ),
    q$1(
      "मुहावरा: नौ दो ग्यारह होना का अर्थ:",
      "मुहावरा: नौ दो ग्यारह होना का अर्थ:",
      ["जीतना", "भाग जाना", "सो जाना", "गिनना"],
      1,
      "Hindi · मुहावरे",
      "नौ दो ग्यारह होना = भाग जाना।",
      "नौ दो ग्यारह होना = भाग जाना।"
    ),
    q$1(
      "विलोम: उदार",
      "विलोम: उदार",
      ["दानवीर", "कंजूस", "दयालु", "सज्जन"],
      1,
      "Hindi · विलोम",
      "उदार का विलोम कंजूस है।",
      "उदार का विलोम कंजूस है।"
    ),
    q$1(
      "पर्यायवाची: अग्नि",
      "पर्यायवाची: अग्नि",
      ["जल", "अनल", "वायु", "धरा"],
      1,
      "Hindi · पर्यायवाची",
      "अनल, पावक, हुताशन अग्नि के पर्यायवाची हैं।",
      "अनल, पावक, हुताशन अग्नि के पर्यायवाची हैं।"
    ),
    q$1(
      "वर्तनी शुद्ध करें: परिक्षा",
      "वर्तनी शुद्ध करें: परिक्षा",
      ["परीक्षा", "पारीक्षा", "प्रिक्षा", "परिक्ष्या"],
      0,
      "Hindi · वर्तनी",
      "शुद्ध रूप परीक्षा है।",
      "शुद्ध रूप परीक्षा है।"
    ),
    q$1(
      "काल पहचानें: वह खेलेगा।",
      "काल पहचानें: वह खेलेगा।",
      ["भूतकाल", "वर्तमान काल", "भविष्य काल", "पूर्ण काल"],
      2,
      "Hindi · काल",
      "गा प्रत्यय भविष्य काल दर्शाता है।",
      "गा प्रत्यय भविष्य काल दर्शाता है।"
    ),
    q$1(
      "वाच्य बदलें: बच्चा पुस्तक पढ़ता है। (कर्मवाच्य)",
      "वाच्य बदलें: बच्चा पुस्तक पढ़ता है। (कर्मवाच्य)",
      ["पुस्तक बच्चे से पढ़ी जाती है।", "बच्चा पुस्तक से पढ़ता है।", "पुस्तक बच्चा पढ़ती है।", "बच्चे ने पुस्तक पढ़ी।"],
      0,
      "Hindi · वाच्य",
      "कर्म प्रधान होकर क्रिया कर्म के अनुसार बदलती है → पुस्तक पढ़ी जाती है।",
      "कर्म प्रधान होकर क्रिया कर्म के अनुसार बदलती है → पुस्तक पढ़ी जाती है।"
    ),
    q$1(
      "वाक्यांश के लिए एक शब्द: जो सब कुछ जानता हो",
      "वाक्यांश के लिए एक शब्द: जो सब कुछ जानता हो",
      ["विद्वान", "सर्वज्ञ", "ज्ञानी", "अज्ञ"],
      1,
      "Hindi · एक शब्द",
      "सब कुछ जानने वाला = सर्वज्ञ।",
      "सब कुछ जानने वाला = सर्वज्ञ।"
    ),
    q$1(
      "मिलान करें: नदी का लिंग?",
      "नदी का लिंग?",
      ["पुल्लिंग", "स्त्रीलिंग", "नपुंसकलिंग", "उभयलिंग"],
      1,
      "Hindi · लिंग",
      "नदी स्त्रीलिंग शब्द है।",
      "नदी स्त्रीलिंग शब्द है।"
    ),
    q$1(
      "बहुवचन बनाएँ: बात",
      "बहुवचन बनाएँ: बात",
      ["बातों", "बातें", "बातिया", "बाते"],
      1,
      "Hindi · वचन",
      "बात का बहुवचन बातें है।",
      "बात का बहुवचन बातें है।"
    ),
    q$1(
      "वाक्य शुद्ध करें: मैं रोटी खाता हूँ। (लड़की बोल रही है)",
      "वाक्य शुद्ध करें: मैं रोटी खाता हूँ। (लड़की बोल रही है)",
      ["मैं रोटी खाती हूँ।", "मैं रोटी खाता हूँ।", "मैं रोटी खाऊँगी।", "मैं रोटी खाया।"],
      0,
      "Hindi · वाक्य शुद्धि",
      "स्त्रीलिंग कर्ता के साथ खाती आएगा।",
      "स्त्रीलिंग कर्ता के साथ खाती आएगा।"
    ),
    q$1(
      "गद्यांश: मोहन प्रतिदिन विद्यालय जाता है। वह कक्षा आठवीं में पढ़ता है। मोहन किस कक्षा में पढ़ता है?",
      "गद्यांश: मोहन प्रतिदिन विद्यालय जाता है। वह कक्षा आठवीं में पढ़ता है। मोहन किस कक्षा में पढ़ता है?",
      ["कक्षा 6", "कक्षा 7", "कक्षा 8", "कक्षा 9"],
      2,
      "Hindi · गद्यांश",
      "गद्यांश में कक्षा आठवीं का उल्लेख है।",
      "गद्यांश में कक्षा आठवीं का उल्लेख है।"
    )
  ];
  const JNVST_SET_B = [
    // ================= Mental Ability (40) =================
    q$1(
      "Next number: 4, 9, 16, 25, ?",
      "अगली संख्या: 4, 9, 16, 25, ?",
      ["30", "36", "34", "49"],
      1,
      "MAT · Series",
      "Squares 2², 3², 4², 5² → 6² = 36.",
      "वर्ग 2², 3², 4², 5² → 6² = 36।"
    ),
    q$1(
      "Odd one out: Cow, Goat, Lion, Buffalo",
      "विषम चुनें: गाय, बकरी, शेर, भैंस",
      ["Cow", "Goat", "Lion", "Buffalo"],
      2,
      "MAT · Odd One Out",
      "Lion is wild; the rest are domestic animals.",
      "शेर जंगली है; बाकी पालतू पशु हैं।"
    ),
    q$1(
      "Next letter: B, E, I, N, ?",
      "अगला अक्षर: B, E, I, N, ?",
      ["S", "T", "U", "R"],
      1,
      "MAT · Letter Series",
      "Steps +3, +4, +5, +6 → N + 6 = T.",
      "चरण +3, +4, +5, +6 → N + 6 = T।"
    ),
    q$1(
      "If MOON is written as NPPM, then STAR is written as:",
      "यदि MOON को NPPM लिखा जाता है, तो STAR को लिखेंगे:",
      ["TUBS", "TUBR", "SUBS", "TUCS"],
      0,
      "MAT · Coding",
      "Each letter moves one step forward: S→T, T→U, A→B, R→S.",
      "हर अक्षर एक कदम आगे: S→T, T→U, A→B, R→S।"
    ),
    q$1(
      "Facing south, you turn left then right. Which direction are you facing now?",
      "दक्षिण की ओर मुँह करके पहले बाएँ फिर दाएँ मुड़े। अब किस दिशा में हैं?",
      ["North", "East", "South", "West"],
      2,
      "MAT · Direction",
      "South → East (left) → South (right).",
      "दक्षिण → पूर्व (बाएँ) → दक्षिण (दाएँ)।"
    ),
    q$1(
      "In a row of 30 children, Sita is 14th from the right. What is her position from the left?",
      "30 बच्चों की पंक्ति में सीता दाएँ से 14वीं है। बाएँ से उसका स्थान?",
      ["16", "17", "18", "15"],
      1,
      "MAT · Ranking",
      "30 − 14 + 1 = 17th from the left.",
      "30 − 14 + 1 = बाएँ से 17वीं।"
    ),
    q$1(
      "The sum of the ages of a father and son is 40. If the father is 30, how old is the son?",
      "पिता और पुत्र की आयु का योग 40 है। पिता 30 के हैं तो पुत्र कितने का है?",
      ["8", "10", "12", "15"],
      1,
      "MAT · Age",
      "40 − 30 = 10.",
      "40 − 30 = 10।"
    ),
    q$1(
      "Which capital letter looks the same in a mirror?",
      "कौन-सा बड़ा अक्षर दर्पण में वैसा ही दिखता है?",
      ["B", "A", "C", "D"],
      1,
      "MAT · Mirror Image",
      "A is symmetric about a vertical line; B, C, D change.",
      "A ऊर्ध्वाधर रेखा के बारे में सममित है; B, C, D बदल जाते हैं।"
    ),
    q$1(
      "If 1 January is Wednesday, what is 1 February? (January has 31 days)",
      "यदि 1 जनवरी बुधवार है, तो 1 फरवरी क्या होगी? (जनवरी में 31 दिन)",
      ["Friday", "Saturday", "Sunday", "Thursday"],
      1,
      "MAT · Calendar",
      "31 days → remainder 3 → Wednesday + 3 = Saturday.",
      "31 दिन → शेष 3 → बुधवार + 3 = शनिवार।"
    ),
    q$1(
      "What is the angle between the hands at 6 o'clock?",
      "6 बजे सुइयों के बीच कितना कोण है?",
      ["90 degrees", "180 degrees", "120 degrees", "150 degrees"],
      1,
      "MAT · Clock",
      "Hands are opposite each other → 180 degrees.",
      "सुइयाँ आमने-सामने हैं → 180 अंश।"
    ),
    q$1(
      "Next number: 7, 14, 28, 56, ?",
      "अगली संख्या: 7, 14, 28, 56, ?",
      ["98", "112", "84", "120"],
      1,
      "MAT · Series",
      "Doubling each time → 56 × 2 = 112.",
      "हर बार दोगुना → 56 × 2 = 112।"
    ),
    q$1(
      "Which is the 5th letter from the right in the English alphabet?",
      "अंग्रेज़ी वर्णमाला में दाएँ से 5वाँ अक्षर?",
      ["U", "V", "W", "T"],
      1,
      "MAT · Alphabet",
      "26 − 5 + 1 = 22 → V.",
      "26 − 5 + 1 = 22 → V।"
    ),
    q$1(
      "Pointing to a photo: She is the daughter of my grandfather's only son. Who is she to me?",
      "फोटो की ओर इशारा: वह मेरे दादा के एकमात्र बेटे की बेटी है। वह मेरे लिए कौन है?",
      ["Mother", "Sister", "Aunt", "Daughter"],
      1,
      "MAT · Relation",
      "Grandfather's only son = my father → his daughter = my sister.",
      "दादा का एकमात्र बेटा = मेरे पिता → उनकी बेटी = मेरी बहन।"
    ),
    q$1(
      "Odd one out: Cube, Sphere, Cylinder, Square",
      "विषम चुनें: घन, गोला, बेलन, वर्ग",
      ["Cube", "Sphere", "Cylinder", "Square"],
      3,
      "MAT · Odd One Out",
      "Square is 2-dimensional; the others are solids.",
      "वर्ग द्विविमीय है; बाकी ठोस हैं।"
    ),
    q$1(
      "Which of these is a composite number?",
      "इनमें से कौन भाज्य संख्या है?",
      ["17", "19", "21", "23"],
      2,
      "MAT · Numbers",
      "21 = 3 × 7; 17, 19, 23 are prime.",
      "21 = 3 × 7; 17, 19, 23 अभाज्य हैं।"
    ),
    q$1(
      "Dictionary order: Apple, Mango, Banana, Cherry. Which is third?",
      "शब्दकोश क्रम: Apple, Mango, Banana, Cherry। तीसरा कौन?",
      ["Apple", "Mango", "Banana", "Cherry"],
      3,
      "MAT · Ordering",
      "Order: Apple, Banana, Cherry, Mango → third is Cherry.",
      "क्रम: Apple, Banana, Cherry, Mango → तीसरा Cherry।"
    ),
    q$1(
      "Next number: 100, 50, 25, 12.5, ?",
      "अगली संख्या: 100, 50, 25, 12.5, ?",
      ["6", "6.25", "5", "12"],
      1,
      "MAT · Series",
      "Halving each time → 12.5 ÷ 2 = 6.25.",
      "हर बार आधा → 12.5 ÷ 2 = 6.25।"
    ),
    q$1(
      "Odd pair: 4-2, 6-3, 8-4, 9-5",
      "विषम जोड़ा: 4-2, 6-3, 8-4, 9-5",
      ["4-2", "6-3", "8-4", "9-5"],
      3,
      "MAT · Odd Pair",
      "First is double the second (9-5 breaks it: 9 ≠ 2×5).",
      "पहला दूसरे का दुगुना है (9-5 में नहीं: 9 ≠ 2×5)।"
    ),
    q$1(
      "If 3#2 = 9 and 4#2 = 16, then 5#2 = ?",
      "यदि 3#2 = 9 और 4#2 = 16, तो 5#2 = ?",
      ["20", "25", "30", "10"],
      1,
      "MAT · Pattern",
      "# means square of the first number → 5² = 25.",
      "# का अर्थ पहली संख्या का वर्ग है → 5² = 25।"
    ),
    q$1(
      "How many times does the digit 5 appear from 1 to 50?",
      "1 से 50 तक अंक 5 कितनी बार आता है?",
      ["5", "6", "7", "4"],
      1,
      "MAT · Counting",
      "5, 15, 25, 35, 45, 50 → 6 times.",
      "5, 15, 25, 35, 45, 50 → 6 बार।"
    ),
    q$1(
      "How many vowels are in BEAUTIFUL?",
      "BEAUTIFUL में कितने स्वर हैं?",
      ["4", "5", "6", "7"],
      1,
      "MAT · Words",
      "E, A, U, I, U → 5 vowels.",
      "E, A, U, I, U → 5 स्वर।"
    ),
    q$1(
      "Facing east, turn left twice. Which direction now?",
      "पूर्व की ओर मुँह करके दो बार बाएँ मुड़े। अब कौन-सी दिशा?",
      ["East", "North", "West", "South"],
      2,
      "MAT · Direction",
      "East → North → West.",
      "पूर्व → उत्तर → पश्चिम।"
    ),
    q$1(
      "Next letter: M, K, I, G, ?",
      "अगला अक्षर: M, K, I, G, ?",
      ["E", "F", "D", "C"],
      0,
      "MAT · Letter Series",
      "Two letters back each time → E.",
      "हर बार दो अक्षर पीछे → E।"
    ),
    q$1(
      "1 hour equals how many seconds?",
      "1 घंटा में कितने सेकंड होते हैं?",
      ["60", "360", "3600", "36000"],
      2,
      "MAT · Units",
      "60 minutes × 60 seconds = 3600.",
      "60 मिनट × 60 सेकंड = 3600।"
    ),
    q$1(
      "Odd one out: Circle, Triangle, Square, Rectangle",
      "विषम चुनें: वृत्त, त्रिभुज, वर्ग, आयत",
      ["Circle", "Triangle", "Square", "Rectangle"],
      0,
      "MAT · Odd One Out",
      "Circle has no straight sides; the rest have.",
      "वृत्त की कोई सीधी भुजा नहीं; बाकी की हैं।"
    ),
    q$1(
      "If SIT = 48 (19+9+20), then TAP = ?",
      "यदि SIT = 48 (19+9+20), तो TAP = ?",
      ["36", "37", "38", "35"],
      1,
      "MAT · Coding",
      "T20 + A1 + P16 = 37.",
      "T20 + A1 + P16 = 37।"
    ),
    q$1(
      "Next number: 1, 1, 2, 3, 5, 8, ?",
      "अगली संख्या: 1, 1, 2, 3, 5, 8, ?",
      ["11", "13", "12", "15"],
      1,
      "MAT · Series",
      "Fibonacci: each is the sum of the previous two → 5 + 8 = 13.",
      "फिबोनाची: हर संख्या पिछली दो का योग → 5 + 8 = 13।"
    ),
    q$1(
      "Book : Read :: Pen : ?",
      "पुस्तक : पढ़ना :: कलम : ?",
      ["Draw", "Write", "Cut", "Fold"],
      1,
      "MAT · Analogy",
      "A book is used for reading, a pen for writing.",
      "पुस्तक पढ़ने के लिए, कलम लिखने के लिए।"
    ),
    q$1(
      "In a class of 40, Ravi is 18th from the top. What is his rank from the bottom?",
      "40 के वर्ग में रवि ऊपर से 18वाँ है। नीचे से कौन-सा स्थान?",
      ["22", "23", "24", "21"],
      1,
      "MAT · Ranking",
      "40 − 18 + 1 = 23.",
      "40 − 18 + 1 = 23।"
    ),
    q$1(
      "A clock shows 9:15. What time appears in a mirror?",
      "घड़ी 9:15 दिखाती है। दर्पण में क्या दिखेगा?",
      ["2:45", "3:45", "2:15", "3:15"],
      0,
      "MAT · Mirror Time",
      "11:60 − 9:15 = 2:45.",
      "11:60 − 9:15 = 2:45।"
    ),
    q$1(
      "Largest 3-digit number divisible by 5?",
      "5 से विभाज्य सबसे बड़ी 3-अंकीय संख्या?",
      ["990", "995", "999", "985"],
      1,
      "MAT · Numbers",
      "995 ends in 5 and is the largest below 1000.",
      "995 5 पर समाप्त होती है और 1000 से नीचे सबसे बड़ी है।"
    ),
    q$1(
      "Which letter is 2nd to the right of P?",
      "P से दूसरा दाएँ अक्षर?",
      ["O", "Q", "R", "N"],
      2,
      "MAT · Alphabet",
      "P → Q (1st) → R (2nd).",
      "P → Q (पहला) → R (दूसरा)।"
    ),
    q$1(
      "Next number: 2, 6, 18, 54, ?",
      "अगली संख्या: 2, 6, 18, 54, ?",
      ["108", "162", "216", "144"],
      1,
      "MAT · Series",
      "Multiply by 3 → 54 × 3 = 162.",
      "3 से गुणा → 54 × 3 = 162।"
    ),
    q$1(
      "Odd one out: 5, 10, 15, 21",
      "विषम चुनें: 5, 10, 15, 21",
      ["5", "10", "15", "21"],
      3,
      "MAT · Odd One Out",
      "21 is not a multiple of 5; the rest are.",
      "21, 5 का गुणज नहीं; बाकी हैं।"
    ),
    q$1(
      "If A < B and B < C, then which is true?",
      "यदि A < B और B < C, तो कौन सत्य है?",
      ["A > C", "A < C", "A = C", "C < A"],
      1,
      "MAT · Reasoning",
      "A is smallest, C largest → A < C.",
      "A सबसे छोटा, C सबसे बड़ा → A < C।"
    ),
    q$1(
      "How many letters are between M and P?",
      "M और P के बीच कितने अक्षर हैं?",
      ["1", "2", "3", "4"],
      1,
      "MAT · Alphabet",
      "N, O → 2 letters.",
      "N, O → 2 अक्षर।"
    ),
    q$1(
      "Next number: 10, 9, 7, 4, ?",
      "अगली संख्या: 10, 9, 7, 4, ?",
      ["0", "1", "2", "-1"],
      0,
      "MAT · Series",
      "Differences −1, −2, −3, −4 → 4 − 4 = 0.",
      "अंतर −1, −2, −3, −4 → 4 − 4 = 0।"
    ),
    q$1(
      "Which word CANNOT be made from the letters of TRIANGLE?",
      "TRIANGLE के अक्षरों से कौन-सा शब्द नहीं बन सकता?",
      ["RAIN", "TABLE", "LATE", "MILK"],
      3,
      "MAT · Words",
      "MILK needs M and K which are not in TRIANGLE.",
      "MILK के लिए M और K चाहिए जो TRIANGLE में नहीं हैं।"
    ),
    q$1(
      "Smallest 2-digit composite number?",
      "सबसे छोटी 2-अंकीय भाज्य संख्या?",
      ["11", "10", "12", "9"],
      1,
      "MAT · Numbers",
      "10 = 2 × 5 is the smallest 2-digit composite (9 is 1-digit).",
      "10 = 2 × 5 सबसे छोटी 2-अंकीय भाज्य है (9 एक-अंकीय है)।"
    ),
    q$1(
      "X is above Y, and Z is below Y. Who is topmost?",
      "X, Y के ऊपर है और Z, Y के नीचे है। सबसे ऊपर कौन?",
      ["X", "Y", "Z", "Cannot say"],
      0,
      "MAT · Ordering",
      "X > Y > Z → X is topmost.",
      "X > Y > Z → X सबसे ऊपर।"
    ),
    // ================= Arithmetic (20) =================
    q$1(
      "What is 2/5 of 25?",
      "25 का 2/5 कितना है?",
      ["5", "10", "15", "20"],
      1,
      "Arithmetic · Fraction",
      "25 ÷ 5 = 5; 5 × 2 = 10.",
      "25 ÷ 5 = 5; 5 × 2 = 10।"
    ),
    q$1(
      "What is 0.5 × 12?",
      "0.5 × 12 कितना है?",
      ["5", "6", "7", "4"],
      1,
      "Arithmetic · Decimal",
      "0.5 = 1/2; 12 ÷ 2 = 6.",
      "0.5 = 1/2; 12 ÷ 2 = 6।"
    ),
    q$1(
      "Find the average of 2, 4, 6 and 8.",
      "2, 4, 6 और 8 का औसत?",
      ["4", "5", "6", "7"],
      1,
      "Arithmetic · Average",
      "(2+4+6+8) ÷ 4 = 20 ÷ 4 = 5.",
      "(2+4+6+8) ÷ 4 = 20 ÷ 4 = 5।"
    ),
    q$1(
      "An item costs Rs 80 and is sold for Rs 100. Profit percent?",
      "वस्तु 80 रुपये की, बिकी 100 में। लाभ प्रतिशत?",
      ["20%", "25%", "30%", "15%"],
      1,
      "Arithmetic · Profit",
      "Profit 20 on 80 → 20/80 × 100 = 25%.",
      "80 पर 20 लाभ → 20/80 × 100 = 25%।"
    ),
    q$1(
      "LCM of 4 and 6?",
      "4 और 6 का LCM?",
      ["6", "12", "24", "8"],
      1,
      "Arithmetic · LCM",
      "Multiples of 6: 6, 12 → first common is 12.",
      "6 के गुणज: 6, 12 → पहला साझा 12।"
    ),
    q$1(
      "HCF of 15 and 25?",
      "15 और 25 का HCF?",
      ["3", "5", "10", "15"],
      1,
      "Arithmetic · HCF",
      "Common factors 1, 5 → HCF is 5.",
      "साझा गुणनखंड 1, 5 → HCF 5।"
    ),
    q$1(
      "Simple interest on Rs 500 at 4% for 3 years?",
      "500 रुपये पर 4% से 3 वर्ष का साधारण ब्याज?",
      ["40", "60", "80", "20"],
      1,
      "Arithmetic · Interest",
      "500 × 4 × 3 / 100 = 60.",
      "500 × 4 × 3 / 100 = 60।"
    ),
    q$1(
      "What is 1/3 + 1/6?",
      "1/3 + 1/6 कितना है?",
      ["2/9", "1/2", "1/3", "2/6"],
      1,
      "Arithmetic · Fraction",
      "2/6 + 1/6 = 3/6 = 1/2.",
      "2/6 + 1/6 = 3/6 = 1/2।"
    ),
    q$1(
      "A bus covers 90 km in 3 hours. Its speed?",
      "बस 3 घंटे में 90 किमी चलती है। चाल?",
      ["20 km/h", "30 km/h", "45 km/h", "60 km/h"],
      1,
      "Arithmetic · Speed",
      "90 ÷ 3 = 30 km/h.",
      "90 ÷ 3 = 30 किमी/घंटा।"
    ),
    q$1(
      "Perimeter of a square of side 6 cm?",
      "6 सेमी भुजा वाले वर्ग का परिमाप?",
      ["12 cm", "24 cm", "36 cm", "18 cm"],
      1,
      "Arithmetic · Geometry",
      "4 × 6 = 24 cm.",
      "4 × 6 = 24 सेमी।"
    ),
    q$1(
      "Area of a rectangle 8 cm by 4 cm?",
      "8 सेमी × 4 सेमी आयत का क्षेत्रफल?",
      ["12 sq cm", "24 sq cm", "32 sq cm", "16 sq cm"],
      2,
      "Arithmetic · Geometry",
      "8 × 4 = 32 sq cm.",
      "8 × 4 = 32 वर्ग सेमी।"
    ),
    q$1(
      "What is 25% of 80?",
      "80 का 25%?",
      ["15", "20", "25", "30"],
      1,
      "Arithmetic · Percentage",
      "80 ÷ 4 = 20 (25% is one quarter).",
      "80 ÷ 4 = 20 (25% एक चौथाई है)।"
    ),
    q$1(
      "Rs 64 is shared in the ratio 5:3. What is the larger share?",
      "64 रुपये 5:3 में बाँटे जाएँ। बड़ा हिस्सा?",
      ["40", "24", "32", "16"],
      0,
      "Arithmetic · Ratio",
      "Total parts 8 → one part 8 → larger 5 × 8 = 40.",
      "कुल भाग 8 → एक भाग 8 → बड़ा 5 × 8 = 40।"
    ),
    q$1(
      "A job takes 4 days. What part is done in 1 day?",
      "काम 4 दिन में होता है। 1 दिन में कितना भाग?",
      ["1/2", "1/4", "1/3", "1/5"],
      1,
      "Arithmetic · Work",
      "The whole job is 1 → 1 day of 4 = 1/4.",
      "कुल काम 1 → 4 में से 1 दिन = 1/4।"
    ),
    q$1(
      "3 kg of rice cost Rs 60. What do 7 kg cost?",
      "3 किलो चावल 60 रुपये का है। 7 किलो कितने का?",
      ["120", "140", "160", "100"],
      1,
      "Arithmetic · Unitary",
      "1 kg = 20 → 7 kg = 140.",
      "1 किलो = 20 → 7 किलो = 140।"
    ),
    q$1(
      "What is (−8) + 3?",
      "(−8) + 3 कितना है?",
      ["−11", "−5", "5", "11"],
      1,
      "Arithmetic · Integers",
      "3 steps right from −8 lands on −5.",
      "−8 से 3 कदम दाएँ → −5।"
    ),
    q$1(
      "Write 5/8 as a decimal.",
      "5/8 को दशमलव में लिखें।",
      ["0.58", "0.625", "0.65", "0.615"],
      1,
      "Arithmetic · Decimal",
      "5 ÷ 8 = 0.625.",
      "5 ÷ 8 = 0.625।"
    ),
    q$1(
      "Round 6789 to the nearest ten.",
      "6789 को निकटतम दहाई तक पूर्णांकित करें।",
      ["6780", "6790", "6800", "6700"],
      1,
      "Arithmetic · Rounding",
      "Last digit 9 rounds up → 6790.",
      "अंतिम अंक 9 ऊपर जाता है → 6790।"
    ),
    q$1(
      "How long is it from 9:45 to 11:20?",
      "9:45 से 11:20 तक कितना समय?",
      ["1 h 25 m", "1 h 35 m", "2 h 25 m", "1 h 45 m"],
      1,
      "Arithmetic · Time",
      "9:45 → 10:45 is 1 h; 10:45 → 11:20 is 35 m → 1 h 35 m.",
      "9:45 → 10:45 एक घंटा; 10:45 → 11:20 35 मिनट → 1 घंटा 35 मिनट।"
    ),
    q$1(
      "Square root of 169?",
      "169 का वर्गमूल?",
      ["12", "13", "14", "11"],
      1,
      "Arithmetic · Square Root",
      "13 × 13 = 169.",
      "13 × 13 = 169।"
    ),
    // ================= Language (20) =================
    q$1(
      "Synonym (पर्यायवाची) of पृथ्वी:",
      "पृथ्वी का पर्यायवाची:",
      ["आकाश", "धरती", "सूर्य", "नदी"],
      1,
      "Language · Hindi",
      "धरती, भूमि, वसुधा are synonyms of पृथ्वी.",
      "धरती, भूमि, वसुधा पृथ्वी के पर्यायवाची हैं।"
    ),
    q$1(
      "Antonym (विलोम) of उचित:",
      "उचित का विलोम:",
      ["सही", "अनुचित", "ठीक", "उपयुक्त"],
      1,
      "Language · Hindi",
      "उचित (proper) ↔ अनुचित (improper).",
      "उचित का उल्टा अनुचित है।"
    ),
    q$1(
      "Meaning of the idiom अंधे की लाठी:",
      "मुहावरे अंधे की लाठी का अर्थ:",
      ["अंधा आदमी", "एकमात्र सहारा", "लाठी चोरी", "कमज़ोरी"],
      1,
      "Language · Hindi",
      "अंधे की लाठी = the only support (एकमात्र सहारा).",
      "अंधे की लाठी = एकमात्र सहारा।"
    ),
    q$1(
      "One word for जो सब कुछ जानता हो:",
      "जो सब कुछ जानता हो, के लिए एक शब्द:",
      ["विद्वान", "सर्वज्ञ", "ज्ञानी", "अज्ञ"],
      1,
      "Language · Hindi",
      "सब कुछ जानने वाला = सर्वज्ञ (omniscient).",
      "सब कुछ जानने वाला = सर्वज्ञ।"
    ),
    q$1(
      "Join by sandhi: राम + अयन = ?",
      "संधि कीजिए: राम + अयन = ?",
      ["रामायण", "राम्अयन", "रामयन", "रामौयन"],
      0,
      "Language · Hindi",
      "अ + अ = आ (दीर्घ संधि) → रामायण.",
      "अ + अ = आ (दीर्घ संधि) → रामायण।"
    ),
    q$1(
      "Gender (लिंग) of नदी:",
      "नदी का लिंग:",
      ["पुल्लिंग", "स्त्रीलिंग", "नपुंसकलिंग", "उभयलिंग"],
      1,
      "Language · Hindi",
      "नदी is feminine (स्त्रीलिंग).",
      "नदी स्त्रीलिंग है।"
    ),
    q$1(
      "Plural (बहुवचन) of बात:",
      "बात का बहुवचन:",
      ["बातों", "बातें", "बातिया", "बाते"],
      1,
      "Language · Hindi",
      "बात → बातें.",
      "बात का बहुवचन बातें है।"
    ),
    q$1(
      "Tense of वह खेलेगा:",
      "वह खेलेगा — कौन-सा काल है?",
      ["भूतकाल", "वर्तमान काल", "भविष्य काल", "पूर्ण काल"],
      2,
      "Language · Hindi",
      "गा ending shows a future action → future tense.",
      "गा अंत भविष्य क्रिया दिखाता है।"
    ),
    q$1(
      "Correct spelling:",
      "शुद्ध वर्तनी कौन-सी है?",
      ["विद्यालय", "विध्यालय", "विद्यलाय", "विद्यलय"],
      0,
      "Language · Hindi",
      "Correct spelling is विद्यालय.",
      "शुद्ध वर्तनी विद्यालय है।"
    ),
    q$1(
      "Meaning of the idiom कान भरना:",
      "मुहावरे कान भरना का अर्थ:",
      ["सुनना", "चुगली करना", "बहरा होना", "कान साफ करना"],
      1,
      "Language · Hindi",
      "कान भरना = to gossip / backbite (चुगली करना).",
      "कान भरना = चुगली करना।"
    ),
    q$1(
      "Synonym of happy:",
      "happy का पर्यायवाची:",
      ["sad", "glad", "angry", "tired"],
      1,
      "Language · English",
      "Happy = glad.",
      "Happy का अर्थ glad है।"
    ),
    q$1(
      "Antonym of difficult:",
      "difficult का विलोम:",
      ["hard", "easy", "tough", "strong"],
      1,
      "Language · English",
      "Difficult ↔ easy.",
      "Difficult का उल्टा easy है।"
    ),
    q$1(
      "They ___ playing cricket yesterday.",
      "They ___ playing cricket yesterday.",
      ["are", "were", "was", "is"],
      1,
      "Language · English",
      "They is plural and the sentence is past → were.",
      "They बहुवचन है और वाक्य भूतकाल का → were।"
    ),
    q$1(
      "She is ___ university student.",
      "She is ___ university student.",
      ["a", "an", "the", "no article"],
      0,
      "Language · English",
      "University begins with the y sound, so a is used.",
      "University का उच्चारण य से शुरू होता है, इसलिए a आता है।"
    ),
    q$1(
      "Plural of foot:",
      "foot का बहुवचन:",
      ["foots", "feet", "footes", "feets"],
      1,
      "Language · English",
      "Irregular plural: foot → feet.",
      "अनियमित बहुवचन: foot → feet।"
    ),
    q$1(
      "Past tense of see:",
      "see का भूतकाल:",
      ["seed", "saw", "seen", "seeing"],
      1,
      "Language · English",
      "see → saw (seen is the past participle).",
      "see → saw (seen कृदंत है)।"
    ),
    q$1(
      "He lives ___ Patna.",
      "He lives ___ Patna.",
      ["at", "in", "on", "to"],
      1,
      "Language · English",
      "In is used with cities and countries.",
      "शहर और देश के साथ in आता है।"
    ),
    q$1(
      "Which sentence is correct?",
      "कौन-सा वाक्य शुद्ध है?",
      ["He don’t like tea.", "He doesn’t like tea.", "He not like tea.", "He not likes tea."],
      1,
      "Language · English",
      "Third person singular he takes does: he doesn’t like tea.",
      "प्रथम पुरुष एकवचन he के साथ does: he doesn’t like tea।"
    ),
    q$1(
      "Read: The sun rises in the east. Birds fly in the sky. Where does the sun rise?",
      "पढ़ें: सूरज पूर्व में उगता है। पक्षी आकाश में उड़ते हैं। सूरज कहाँ उगता है?",
      ["west", "east", "north", "south"],
      1,
      "Language · Reading",
      "The first sentence says in the east.",
      "पहला वाक्य कहता है पूर्व में।"
    ),
    q$1(
      "One word for a doctor who treats children:",
      "बच्चों का इलाज करने वाले डॉक्टर के लिए एक शब्द:",
      ["surgeon", "paediatrician", "dentist", "physician"],
      1,
      "Language · English",
      "A child specialist is a paediatrician.",
      "बच्चों के विशेषज्ञ को paediatrician कहते हैं।"
    )
  ];
