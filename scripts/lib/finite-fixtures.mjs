export const landlockedCountries = [
  'Afghanistan', 'Andorra', 'Armenia', 'Austria', 'Azerbaijan', 'Belarus', 'Bhutan', 'Bolivia', 'Botswana',
  'Burkina Faso', 'Burundi', 'Central African Republic', 'Chad', 'Czechia', 'Eswatini', 'Ethiopia', 'Hungary',
  'Kazakhstan', 'Kyrgyzstan', 'Laos', 'Lesotho', 'Liechtenstein', 'Luxembourg', 'Malawi', 'Mali', 'Moldova',
  'Mongolia', 'Nepal', 'Niger', 'North Macedonia', 'Paraguay', 'Rwanda', 'San Marino', 'Serbia', 'Slovakia',
  'South Sudan', 'Switzerland', 'Tajikistan', 'Turkmenistan', 'Uganda', 'Uzbekistan', 'Vatican City', 'Zambia', 'Zimbabwe',
];

export const dwarfPlanets = ['Ceres', 'Pluto', 'Haumea', 'Makemake', 'Eris'];

export const constellations = [
  'Andromeda', 'Antlia', 'Apus', 'Aquarius', 'Aquila', 'Ara', 'Aries', 'Auriga', 'Boötes', 'Caelum',
  'Camelopardalis', 'Cancer', 'Canes Venatici', 'Canis Major', 'Canis Minor', 'Capricornus', 'Carina',
  'Cassiopeia', 'Centaurus', 'Cepheus', 'Cetus', 'Chamaeleon', 'Circinus', 'Columba', 'Coma Berenices',
  'Corona Australis', 'Corona Borealis', 'Corvus', 'Crater', 'Crux', 'Cygnus', 'Delphinus', 'Dorado', 'Draco',
  'Equuleus', 'Eridanus', 'Fornax', 'Gemini', 'Grus', 'Hercules', 'Horologium', 'Hydra', 'Hydrus', 'Indus',
  'Lacerta', 'Leo', 'Leo Minor', 'Lepus', 'Libra', 'Lupus', 'Lynx', 'Lyra', 'Mensa', 'Microscopium',
  'Monoceros', 'Musca', 'Norma', 'Octans', 'Ophiuchus', 'Orion', 'Pavo', 'Pegasus', 'Perseus', 'Phoenix',
  'Pictor', 'Pisces', 'Piscis Austrinus', 'Puppis', 'Pyxis', 'Reticulum', 'Sagitta', 'Sagittarius', 'Scorpius',
  'Sculptor', 'Scutum', 'Serpens', 'Sextans', 'Taurus', 'Telescopium', 'Triangulum', 'Triangulum Australe',
  'Tucana', 'Ursa Major', 'Ursa Minor', 'Vela', 'Virgo', 'Volans', 'Vulpecula',
];

export const officialSouthAfricanLanguages = [
  'Afrikaans', 'English', 'isiNdebele', 'isiXhosa', 'isiZulu', 'Sepedi', 'Sesotho', 'Setswana',
  'South African Sign Language', 'siSwati', 'Tshivenda', 'Xitsonga',
];

export const fixtureAliases = {
  'South African Sign Language': ['SASL'],
  'KwaZulu-Natal': ['KZN'],
  'Vatican City': ['Vatican City State', 'Holy See'],
  Laos: ["Lao People's Democratic Republic", 'Lao PDR'],
  Moldova: ['Republic of Moldova'],
  Bolivia: ['Plurinational State of Bolivia'],
};

export const coreFiniteSpecs = [
  {
    id: 'landlocked-countries', questionId: 'geo-07', expectedCount: 44, canonicalNames: landlockedCountries,
    authority: 'United Nations OHRLLS / World Bank geographic definition', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['Lesotho', 'Botswana', 'Niger', 'Uzbekistan', 'Switzerland'],
    mustReject: ['South Africa', 'Brazil', 'Japan'],
  },
  {
    id: 'planets', questionId: 'science-01', expectedCount: 8,
    canonicalNames: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    authority: 'NASA/JPL and IAU planet definition', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['Earth', 'Neptune'], mustReject: ['Pluto'],
  },
  {
    id: 'dwarf-planets', questionId: 'science-dwarf-planets', expectedCount: 5, canonicalNames: dwarfPlanets,
    authority: 'NASA Solar System Exploration', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['Pluto', 'Ceres'], mustReject: ['Earth'],
  },
  {
    id: 'chemical-elements', questionId: 'science-03', expectedCount: 118, canonicalNames: null,
    authority: 'IUPAC periodic table / PubChem snapshot', snapshotDate: '2026-11-27', dynamic: false,
    mustAccept: ['Hydrogen', 'Oganesson'], mustReject: ['Water'],
  },
  {
    id: 'iau-constellations', questionId: 'science-constellations', expectedCount: 88, canonicalNames: constellations,
    authority: 'International Astronomical Union', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['Orion', 'Crux', 'Boötes'], mustReject: ['Big Dipper'],
  },
  {
    id: 'sa-provinces', questionId: 'sa-01', expectedCount: 9,
    canonicalNames: ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape'],
    authority: 'South African Government', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['Gauteng', 'KwaZulu-Natal', 'KZN'], mustReject: ['Johannesburg'],
  },
  {
    id: 'sa-official-languages', questionId: 'words-04', expectedCount: 12, canonicalNames: officialSouthAfricanLanguages,
    authority: 'South African Government / Parliament', snapshotDate: '2026-11-28', dynamic: false,
    mustAccept: ['South African Sign Language', 'SASL', 'isiZulu'], mustReject: ['French'],
  },
];
