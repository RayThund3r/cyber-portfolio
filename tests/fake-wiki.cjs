// A fake Wikipedia for offline tests: realistic page openings, decoys (lists, disambiguation), redirects, "did you mean".
// install() replaces global.fetch with something that answers the same API calls the assistant makes.
const P = (title, extract, opt = {}) => ({ title, extract, redirects: opt.r || [], disambig: !!opt.d });
const DOCS = [
  // places
  P('Uganda', 'Uganda, officially the Republic of Uganda, is a landlocked country in East Africa. The capital city is Kampala. Uganda gained independence from the United Kingdom on 9 October 1962.'),
  P('Kampala', 'Kampala is the capital and largest city of Uganda. The city proper has a population of 1,680,600 as of the 2014 census and is located near the shores of Lake Victoria.'),
  P('Kenya', 'Kenya, officially the Republic of Kenya, is a country located in East Africa. Its capital and largest city is Nairobi. Kenya has a population of more than 47 million.'),
  P('Nairobi', 'Nairobi is the capital and largest city of Kenya. The city lies in the south of the country, in the Nairobi Area. Its population was 4.4 million in the 2019 census.'),
  P('Tanzania', 'Tanzania, officially the United Republic of Tanzania, is a country in East Africa. Its capital city is Dodoma, while Dar es Salaam is the largest city.'),
  P('Rwanda', 'Rwanda, officially the Republic of Rwanda, is a landlocked country in the Great Lakes region of east-central Africa. Its capital and largest city is Kigali.'),
  P('Nile', 'The Nile is a major north-flowing river in northeastern Africa. It flows into the Mediterranean Sea. The Nile is among the longest rivers in the world at about 6,650 km. Its sources include Lake Victoria.'),
  P('Lake Victoria', "Lake Victoria is one of the African Great Lakes. It is the largest lake in Africa by area and the world's largest tropical lake. It is shared by Tanzania, Uganda and Kenya."),
  P('Mount Kilimanjaro', 'Mount Kilimanjaro is a dormant volcano in Tanzania. It has three volcanic cones. It is the highest mountain in Africa and the highest free-standing mountain above sea level in the world, at 5,895 metres.', { r: ['Kilimanjaro'] }),
  P('Rwenzori Mountains', 'The Rwenzori Mountains are a mountain range in eastern equatorial Africa, located on the border between Uganda and the Democratic Republic of the Congo. The highest peak is Margherita Peak at 5,109 metres.'),
  P('Africa', 'Africa is the world\'s second-largest and second-most populous continent after Asia. At about 30.3 million km2 it covers 20% of Earth\'s land area.'),
  P('Sahara', 'The Sahara is a desert spanning across North Africa. With an area of 9,200,000 square kilometres, it is the largest hot desert in the world.'),
  P('Japan', 'Japan is an island country in East Asia. Its capital and largest city is Tokyo. Japan has a population of about 125 million.'),
  P('Tokyo', 'Tokyo, officially the Tokyo Metropolis, is the capital and most populous city of Japan.'),
  P('France', 'France, officially the French Republic, is a country located primarily in Western Europe. Its capital is Paris.'),
  P('Paris', 'Paris is the capital and most populous city of France.'),
  P('United States', 'The United States of America, commonly known as the United States or America, is a country primarily located in North America. Its capital is Washington, D.C.', { r: ['USA', 'America'] }),
  P('China', 'China, officially the People\'s Republic of China, is a country in East Asia. Its capital is Beijing and its largest city is Shanghai.'),
  P('India', 'India, officially the Republic of India, is a country in South Asia. It is the most populous country in the world. Its capital is New Delhi.'),
  P('Brazil', 'Brazil, officially the Federative Republic of Brazil, is the largest country in both South America and Latin America. It is the only country in the Americas to have Portuguese as an official language.'),
  P('Australia', 'Australia, officially the Commonwealth of Australia, is a country comprising the mainland of the Australian continent. Its capital is Canberra and its largest city is Sydney.'),
  P('Canada', 'Canada is a country in North America. Its capital is Ottawa and its largest city is Toronto.'),
  P('Egypt', 'Egypt, officially the Arab Republic of Egypt, is a transcontinental country spanning the northeast corner of Africa and the Sinai Peninsula. Its capital is Cairo.'),
  P('Nigeria', 'Nigeria, officially the Federal Republic of Nigeria, is a country in West Africa. Its capital is Abuja and its largest city is Lagos. It is the most populous country in Africa.'),
  P('South Africa', 'South Africa, officially the Republic of South Africa, is the southernmost country in Africa. It has three capital cities: Pretoria, Cape Town and Bloemfontein.'),
  P('Mount Everest', "Mount Everest is Earth's highest mountain above sea level, located in the Mahalangur Himal sub-range of the Himalayas. Its elevation of 8,848.86 m (29,031.7 ft) was most recently established in 2020 by the Chinese and Nepali authorities.", { r: ['Everest'] }),
  P('Amazon River', 'The Amazon River in South America is the largest river by discharge volume of water in the world, and the disputed longest river system in the world in comparison to the Nile.'),
  P('Pacific Ocean', "The Pacific Ocean is the largest and deepest of Earth's five oceanic divisions."),
  P('Russia', 'Russia, or the Russian Federation, is a country spanning Eastern Europe and North Asia. It is the largest country in the world by area. Its capital is Moscow.'),
  // people
  P('Elon Musk', 'Elon Reeve Musk is a businessman and investor known for his key roles in the space company SpaceX and the automotive company Tesla, Inc. He was born on 28 June 1971 in Pretoria, South Africa.'),
  P('Albert Einstein', 'Albert Einstein was a German-born theoretical physicist who is best known for developing the theory of relativity. He was born on 14 March 1879 and died on 18 April 1955.'),
  P('Isaac Newton', 'Sir Isaac Newton was an English polymath active as a mathematician, physicist, astronomer, alchemist, theologian, and author. He formulated the laws of motion and universal gravitation.'),
  P('Barack Obama', 'Barack Hussein Obama II is an American politician who served as the 44th president of the United States from 2009 to 2017. He was born on August 4, 1961, in Honolulu, Hawaii.'),
  P('Nelson Mandela', 'Nelson Rolihlahla Mandela was a South African anti-apartheid activist and politician who served as the first president of South Africa from 1994 to 1999.'),
  P('Yoweri Museveni', 'Yoweri Kaguta Museveni is a Ugandan politician and former rebel who has been the president of Uganda since 1986.'),
  P('Idi Amin', 'Idi Amin Dada Oumee was a Ugandan military officer and politician who served as the third president of Uganda from 1971 to 1979. He ruled as a military dictator.'),
  P('Bill Gates', 'William Henry Gates III is an American businessman, investor, and philanthropist. He is a co-founder of Microsoft, along with his childhood friend Paul Allen.'),
  P('Steve Jobs', 'Steven Paul Jobs was an American businessman, inventor, and investor best known for co-founding the technology company Apple Inc. He was born on February 24, 1955 and died on October 5, 2011.'),
  P('Cristiano Ronaldo', 'Cristiano Ronaldo dos Santos Aveiro is a Portuguese professional footballer who plays as a forward for and captains both Saudi Pro League club Al Nassr and the Portugal national team.'),
  P('Lionel Messi', 'Lionel Andrés Messi, also known as Leo Messi, is an Argentine professional footballer who plays as a forward for and captains both Major League Soccer club Inter Miami and the Argentina national team.'),
  P('Alexander Graham Bell', 'Alexander Graham Bell was a Scottish-born Canadian-American inventor, scientist and engineer who is credited with patenting the first practical telephone.'),
  P('Thomas Edison', 'Thomas Alva Edison was an American inventor and businessman. He developed many devices, including the phonograph, the motion picture camera, and a long-lasting incandescent electric light bulb.'),
  P('Tim Berners-Lee', 'Sir Timothy John Berners-Lee, also known as TimBL, is an English computer scientist best known as the inventor of the World Wide Web.'),
  P('Marie Curie', 'Marie Salomea Skłodowska-Curie was a Polish and naturalised-French physicist and chemist who conducted pioneering research on radioactivity. She was the first woman to win a Nobel Prize.'),
  P('Mahatma Gandhi', 'Mohandas Karamchand Gandhi was an Indian lawyer, anti-colonial nationalist and political ethicist who employed nonviolent resistance to lead the successful campaign for India\'s independence.', { r: ['Gandhi'] }),
  P('William Shakespeare', 'William Shakespeare was an English playwright, poet and actor. He is widely regarded as the greatest writer in the English language. He wrote Hamlet, Macbeth and Romeo and Juliet.', { r: ['Shakespeare'] }),
  P('Sundar Pichai', 'Pichai Sundararajan, better known as Sundar Pichai, is an Indian-American business executive. He is the chief executive officer of Alphabet Inc. and its subsidiary Google.'),
  P('Nikola Tesla', 'Nikola Tesla was a Serbian-American engineer, futurist, and inventor. He is known for his contributions to the design of the modern alternating current (AC) electricity supply system.'),
  // tech
  P('Python (programming language)', 'Python is a high-level, general-purpose programming language. Its design philosophy emphasizes code readability with the use of significant indentation.', { r: ['Python'] }),
  P('Python (genus)', 'Python is a genus of nonvenomous snakes in the family Pythonidae found in Africa and Asia.'),
  P('Python', 'Python may refer to:', { d: true }),
  P('JavaScript', 'JavaScript, often abbreviated as JS, is a programming language and core technology of the World Wide Web, alongside HTML and CSS.'),
  P('Artificial intelligence', 'Artificial intelligence (AI), in its broadest sense, is intelligence exhibited by machines, particularly computer systems. It is a field of research in computer science.', { r: ['AI'] }),
  P('Machine learning', 'Machine learning (ML) is a field of study in artificial intelligence concerned with the development and study of statistical algorithms that can learn from data and generalize to unseen data.'),
  P('Blockchain', 'A blockchain is a distributed ledger with growing lists of records (blocks) that are securely linked together via cryptographic hashes.'),
  P('Bitcoin', 'Bitcoin (abbreviation: BTC; sign: ₿) is the first decentralized cryptocurrency. Nodes in the peer-to-peer network verify transactions through cryptography and record them in a public distributed ledger called a blockchain.'),
  P('Virtual private network', 'A virtual private network (VPN) is a network architecture for virtually extending a private network across one or multiple other networks which are either untrusted or need to be isolated.', { r: ['VPN'] }),
  P('Firewall (computing)', 'In computing, a firewall is a network security system that monitors and controls incoming and outgoing network traffic based on configured security rules.', { r: ['Firewall'] }),
  P('Solid-state drive', 'A solid-state drive (SSD) is a type of solid-state storage device that uses integrated circuits to store data persistently. It is sometimes called semiconductor storage device.', { r: ['SSD'] }),
  P('Hard disk drive', 'A hard disk drive (HDD), hard disk, hard drive, or fixed disk is an electro-mechanical data storage device that stores and retrieves digital data using magnetic storage with one or more rigid rapidly rotating hard disk platters.', { r: ['HDD', 'Hard drive'] }),
  P('HTTP', 'HTTP (Hypertext Transfer Protocol) is an application layer protocol in the Internet protocol suite model for distributed, collaborative, hypermedia information systems.', { r: ['Hypertext Transfer Protocol'] }),
  P('Wi-Fi', 'Wi-Fi is a family of wireless network protocols based on the IEEE 802.11 family of standards, which are commonly used for local area networking of devices and Internet access.', { r: ['WiFi', 'Wifi'] }),
  P('Random-access memory', 'Random-access memory (RAM) is a form of electronic computer memory that can be read and changed in any order, typically used to store working data and machine code.', { r: ['RAM'] }),
  P('Read-only memory', 'Read-only memory (ROM) is a type of non-volatile memory used in computers and other electronic devices. Data stored in ROM cannot be electronically modified after the manufacture of the memory device.', { r: ['ROM'] }),
  P('Router (computing)', 'A router is a networking device that forwards data packets between computer networks. Routers perform the traffic directing functions on the Internet.', { r: ['Router'] }),
  P('Internet', 'The Internet is the global system of interconnected computer networks that uses the Internet protocol suite (TCP/IP) to communicate between networks and devices.'),
  P('History of the Internet', 'The history of the Internet originated in the efforts of scientists and engineers to build and interconnect computer networks.'),
  P('World Wide Web', 'The World Wide Web (WWW), commonly known as the Web, is an information system that enables content sharing over the Internet through user-friendly ways meant to appeal to users beyond IT specialists and hobbyists.', { r: ['WWW', 'The Web'] }),
  P('Cloud computing', 'Cloud computing is the on-demand availability of computer system resources, especially data storage (cloud storage) and computing power, without direct active management by the user.'),
  P('Linux', 'Linux is a family of open-source Unix-like operating systems based on the Linux kernel, an operating system kernel first released on September 17, 1991, by Linus Torvalds.'),
  P('Microsoft Windows', 'Windows is a product line of proprietary graphical operating systems developed and marketed by Microsoft.', { r: ['Windows'] }),
  P('Android (operating system)', 'Android is a mobile operating system based on a modified version of the Linux kernel and other open-source software, designed primarily for touchscreen mobile devices such as smartphones and tablets.', { r: ['Android'] }),
  P('IPhone', 'The iPhone is a line of smartphones produced by Apple Inc. that use Apple\'s own iOS mobile operating system.', { r: ['iPhone'] }),
  P('Google', 'Google LLC is an American multinational technology corporation focused on search engine technology, online advertising, cloud computing, computer software, quantum computing, e-commerce, consumer electronics, and artificial intelligence.'),
  P('Apple Inc.', 'Apple Inc. is an American multinational technology company headquartered in Cupertino, California. It was founded by Steve Jobs, Steve Wozniak and Ronald Wayne in April 1976.', { r: ['Apple'] }),
  P('Microsoft', 'Microsoft Corporation is an American multinational technology conglomerate headquartered in Redmond, Washington. It was founded by Bill Gates and Paul Allen on April 4, 1975.'),
  P('Tesla, Inc.', 'Tesla, Inc. is an American multinational automotive and clean energy company headquartered in Austin, Texas. It designs and manufactures electric vehicles. It was founded in July 2003 by Martin Eberhard and Marc Tarpenning.', { r: ['Tesla'] }),
  P('Meta Platforms', 'Meta Platforms, Inc., doing business as Meta, and formerly named Facebook, Inc., is an American multinational technology conglomerate. Its founder and CEO is Mark Zuckerberg.', { r: ['Facebook'] }),
  P('WhatsApp', 'WhatsApp is an instant messaging and voice-over-IP service owned by technology conglomerate Meta. It allows users to send text, voice messages and video messages.'),
  P('M-Pesa', 'M-Pesa is a mobile phone-based money transfer service, payments and microfinancing service, launched in 2007 by Vodafone Group and Safaricom, the largest mobile network operator in Kenya.', { r: ['Mpesa', 'MPesa'] }),
  P('Bluetooth', 'Bluetooth is a short-range wireless technology standard that is used for exchanging data between fixed and mobile devices over short distances.'),
  P('Global Positioning System', 'The Global Positioning System (GPS) is a satellite-based hyperbolic navigation system owned by the United States Space Force and operated by Mission Delta 31.', { r: ['GPS'] }),
  P('Electric vehicle', 'An electric vehicle (EV) is a vehicle that uses one or more electric motors for propulsion. It can be powered by a collector system, with electricity from extravehicular sources, or it can be powered autonomously by a battery.'),
  P('Solar panel', 'A solar panel is a device that converts sunlight into electricity by using photovoltaic cells. PV cells are made of semiconductor materials, such as silicon, that generate a flow of electrons when light strikes them.', { r: ['Solar panels'] }),
  // science / health
  P('Photosynthesis', 'Photosynthesis is a biological process used by many cellular organisms to convert light energy into chemical energy, which is stored in organic compounds that can later be metabolized through cellular respiration.'),
  P('DNA', 'Deoxyribonucleic acid (DNA) is a polymer composed of two polynucleotide chains that coil around each other to form a double helix. The polymer carries genetic instructions for the development, functioning, growth and reproduction of all known organisms.'),
  P('Gravity', 'In physics, gravity is a fundamental interaction primarily observed as mutual attraction between all things that have mass. Gravity is, by far, the weakest of the four fundamental interactions.'),
  P('Black hole', 'A black hole is a region of spacetime where gravity is so strong that nothing, including light and other electromagnetic waves, has enough energy to escape it.'),
  P('Climate change', 'Present-day climate change includes both global warming—the ongoing increase in global average temperature—and its wider effects on Earth\'s climate system.'),
  P('COVID-19', 'Coronavirus disease 2019 (COVID-19) is a contagious disease caused by the coronavirus SARS-CoV-2. In January 2020, the disease spread worldwide, resulting in the COVID-19 pandemic.', { r: ['COVID', 'Covid', 'Coronavirus disease 2019'] }),
  P('HIV/AIDS', 'The human immunodeficiency viruses (HIV) are two species of Lentivirus that infect humans. Without treatment, they cause acquired immunodeficiency syndrome (AIDS).', { r: ['HIV', 'AIDS'] }),
  P('Malaria', 'Malaria is a mosquito-borne infectious disease that affects humans and other animals. Malaria causes symptoms that typically include fever, fatigue, vomiting, and headaches. It is caused by single-celled microorganisms of the Plasmodium group, spread by the bites of infected female Anopheles mosquitoes.'),
  P('Tuberculosis', 'Tuberculosis (TB) is an infectious disease usually caused by Mycobacterium tuberculosis bacteria. Tuberculosis generally affects the lungs, but it can also affect other parts of the body.'),
  P('Vaccine', 'A vaccine is a biological preparation that provides active acquired immunity to a particular infectious or malignant disease.'),
  P('Entropy', 'Entropy is a scientific concept, most commonly associated with states of disorder, randomness, or uncertainty. The term is used in diverse fields such as classical thermodynamics and information theory.'),
  P('Moon', "The Moon is Earth's only natural satellite. It orbits at an average distance of 384,400 km, about 30 times Earth's diameter."),
  P('Sun', 'The Sun is the star at the centre of the Solar System. It is a massive, hot ball of plasma, heated to incandescence by nuclear fusion reactions in its core.'),
  P('Earth', 'Earth is the third planet from the Sun and the only astronomical object known to harbor life. About 71% of Earth\'s surface is made up of the world ocean.'),
  P('Mars', 'Mars is the fourth planet from the Sun. The surface of Mars is orange-red because it is covered in iron(III) oxide dust, giving it the nickname "the Red Planet".'),
  P('Jupiter', 'Jupiter is the fifth planet from the Sun and the largest in the Solar System. It is a gas giant with a mass more than two and a half times that of all the other planets in the Solar System combined.'),
  P('Mercury', 'Mercury most commonly refers to:', { d: true }),
  P('Mercury (planet)', 'Mercury is the first planet from the Sun and the smallest in the Solar System.'),
  P('Pythagorean theorem', 'In mathematics, the Pythagorean theorem or Pythagoras\' theorem is a fundamental relation in Euclidean geometry between the three sides of a right triangle.'),
  P('Pi', 'The number π (/paɪ/; spelled out as "pi") is a mathematical constant, approximately equal to 3.14159, that is the ratio of a circle\'s circumference to its diameter.'),
  P('Inflation', 'In economics, inflation is an increase in the average price of goods and services in terms of money.'),
  P('Democracy', 'Democracy is a system of government in which state power is vested in the people or the general population of a state.'),
  P('Chess', 'Chess is a board game for two players. It is an abstract strategy game that involves no hidden information and no elements of chance.'),
  P('Association football', 'Association football, more commonly known as football or soccer, is a team sport played between two teams of 11 players who primarily play the game with their feet.', { r: ['Football', 'Soccer'] }),
  P('FIFA World Cup', "The FIFA World Cup, often called the World Cup, is an international association football competition among the senior men's national teams of the members of FIFA."),
  P('2022 FIFA World Cup', 'The 2022 FIFA World Cup was the 22nd FIFA World Cup. It took place in Qatar from 20 November to 18 December 2022. Argentina won the tournament, defeating defending champions France 4-2 on penalties after a 3-3 draw.'),
  P('2018 FIFA World Cup', 'The 2018 FIFA World Cup was the 21st FIFA World Cup. It took place in Russia from 14 June to 15 July 2018. France won the tournament, defeating Croatia 4-2 in the final.'),
  P('World War II', 'World War II or the Second World War was a global conflict between two coalitions: the Allies and the Axis powers. It lasted from 1939 to 1945.', { r: ['WW2', 'WWII', 'Second World War'] }),
  P('World War I', 'World War I or the First World War was a global conflict between two coalitions: the Allied Powers and the Central Powers. It lasted from 28 July 1914 to 11 November 1918.', { r: ['WW1', 'WWI', 'First World War'] }),
  P('List of countries by population (United Nations)', 'This is a list of countries and dependencies by population.'),
  P('List of FIFA World Cup winners', "The FIFA World Cup is an international association football competition contested by the senior men's national teams."),
  // culture / language / local
  P('Matoke', 'Matoke, matooke or ofumbe is a banana dish and staple food of Uganda, Tanzania, Rwanda, Burundi and eastern Democratic Republic of the Congo.', { r: ['Matooke'] }),
  P('Luganda', 'Luganda, or Ganda, is a Bantu language spoken in the African Great Lakes region. It is one of the major languages in Uganda, spoken by the Baganda and other communities in central Uganda.', { r: ['Ganda language'] }),
  P('Swahili language', 'Swahili, also known by its local name Kiswahili, is a Bantu language originally spoken by the Swahili people. It is a lingua franca of the African Great Lakes region and East and Southeast Africa.', { r: ['Swahili', 'Kiswahili'] }),
  P('English language', 'English is a West Germanic language that originated from early medieval England and has since become a global lingua franca.', { r: ['English'] }),
  P('Portuguese language', 'Portuguese is a Western Romance language of the Indo-European language family, originating from the Iberian Peninsula. It is spoken in Brazil, Portugal and several African countries.'),
  P('Meaning of life', 'The meaning of life, or the answer to the question "What is the meaning of life?", pertains to the significance of living or existence in general.'),
  P('Life', 'Life is a quality that distinguishes matter that has biological processes, such as signaling and self-sustaining processes, from that which does not.'),
  P('Love', 'Love is a feeling of strong attraction, emotional attachment, or emotional bond. It is a complex, multifaceted experience.'),
  P('Time', 'Time is the continued sequence of existence and events that occurs in an apparently irreversible succession from the past, through the present, into the future.'),
  P('History of Uganda', 'The history of Uganda covers the land that is today the Republic of Uganda, from prehistory to the present.'),
];
const SUGG = { blockchian: 'blockchain', 'lionell messi': 'lionel messi', 'albert einstien': 'albert einstein', 'photosyntesis': 'photosynthesis', 'elon mask': 'elon musk', 'pythagoras theorm': 'pythagorean theorem', 'machin learning': 'machine learning', 'barak obama': 'barack obama', 'kilimajaro': 'mount kilimanjaro', 'nelson mandella': 'nelson mandela', 'bitcon': 'bitcoin', 'artifical intelligence': 'artificial intelligence', 'uganda kampla': 'kampala uganda' };
const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'is', 'are', 'was', 'what', 'who', 'how', 'do', 'does', 'did', 'to', 'for', 'and', 'or', 'it', 'its', 'by', 'at', 'with', 'from', 'as', 'be', 'this', 'that']);
const words = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
const stem = (w) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');
function search(q, limit = 8) {
  const qw = words(q).filter((w) => !STOP.has(w)).map(stem); const qs = words(q).join(' ');
  return DOCS.map((d) => { const tw = words(d.title).map(stem), ew = words(d.extract).map(stem); let sc = 0;
    qw.forEach((w) => { if (tw.includes(w)) sc += 5; if (ew.includes(w)) sc += 1; });
    if (words(d.title).join(' ') === qs) sc += 20; if (d.redirects.some((r) => words(r).join(' ') === qs)) sc += 20;
    return { d, sc }; }).filter((x) => x.sc >= 1).sort((a, b) => b.sc - a.sc).slice(0, limit).map((x) => x.d);
}
function install() {
  const log = [];
  global.fetch = async (url) => {
    const u = new URL(String(url)); log.push(u.pathname + u.search.slice(0, 90)); const json = (o) => ({ ok: true, json: async () => o });
    if (u.pathname.includes('/rest_v1/page/summary/')) {
      const t = decodeURIComponent(u.pathname.split('/summary/')[1]).replace(/_/g, ' ').toLowerCase();
      const d = DOCS.find((x) => x.title.toLowerCase() === t || x.redirects.some((r) => r.toLowerCase() === t));
      return d ? json({ title: d.title, extract: d.extract, type: d.disambig ? 'disambiguation' : 'standard', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + d.title.replace(/ /g, '_') } } }) : { ok: false, json: async () => ({}) };
    }
    if (u.searchParams.get('generator') === 'search') {
      const r = search(u.searchParams.get('gsrsearch'), +u.searchParams.get('gsrlimit') || 8); const pages = {}; r.forEach((d, i) => { pages[i + 1] = { title: d.title, extract: d.extract, index: i + 1, fullurl: 'https://en.wikipedia.org/wiki/' + d.title.replace(/ /g, '_') }; });
      return json(r.length ? { query: { pages } } : {});
    }
    if (u.searchParams.get('list') === 'search') {
      const q = u.searchParams.get('srsearch').toLowerCase().trim();
      return json({ query: { search: search(q).slice(0, 1).map((d) => ({ title: d.title })), searchinfo: SUGG[q] ? { suggestion: SUGG[q] } : {} } });
    }
    return { ok: false, json: async () => ({}) };
  };
  return log;
}
module.exports = { install, DOCS };
