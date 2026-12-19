export const CROP_OPTIONS = [
  {
    value: 'grape',
    label: 'Grape (द्राक्ष / अंगूर)',
    stages: [
      { value: 'dormant', label: 'Dormant / Pruning' },
      { value: 'bud_break', label: 'Bud Break' },
      { value: 'flowering', label: 'Flowering (Most Sensitive)' },
      { value: 'fruit_set', label: 'Fruit Set & Berry Growth' },
      { value: 'veraison', label: 'Veraison / Ripening' },
    ],
  },
  {
    value: 'onion',
    label: 'Onion (कांदा / प्याज़)',
    stages: [
      { value: 'seedling', label: 'Nursery / Seedling' },
      { value: 'vegetative', label: 'Vegetative Leaf Growth' },
      { value: 'bulb_initiation', label: 'Bulb Initiation' },
      { value: 'maturity', label: 'Bulb Maturity' },
    ],
  },
  {
    value: 'tomato',
    label: 'Tomato (टोमॅटो / टमाटर)',
    stages: [
      { value: 'seedling', label: 'Transplant / Seedling' },
      { value: 'vegetative', label: 'Vegetative Growth' },
      { value: 'flowering', label: 'Flowering (High Sensitivity)' },
      { value: 'fruiting', label: 'Fruiting & Harvest' },
    ],
  },
];

export const IRRIGATION_OPTIONS = [
  { value: 'drip', label: 'Drip Irrigation' },
  { value: 'sprinkler', label: 'Sprinkler Irrigation' },
  { value: 'flood', label: 'Flood / Furrow Irrigation' },
  { value: 'rainfed', label: 'Rainfed / None' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'mr', label: 'Marathi (मराठी)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'en', label: 'English' },
];

export const PRESET_LOCATIONS = [
  { name: 'Niphad Valley (Nashik)', lat: 20.075, lon: 74.106 },
  { name: 'Dindori Vineyards', lat: 20.203, lon: 73.838 },
  { name: 'Baramati Basin (Pune)', lat: 18.151, lon: 74.577 },
  { name: 'Tasgaon Farms (Sangli)', lat: 17.033, lon: 74.604 },
  { key: 'demoValleyTrimbak', name: 'Demo valley plot (Trimbak)', lat: 19.98703, lon: 73.64875 },
  { key: 'demoFlatTrimbak', name: 'Demo flat plot (Trimbak)', lat: 19.98703, lon: 73.60083 },
];

export const DEMO_FARMS = [
  {
    farmId: 'farm123',
    name: 'Godavari Valley Vineyard',
    phone: 'XXXXXX4321',
    lat: 20.075,
    lon: 74.106,
    crop: 'grape',
    stage: 'flowering',
    irrigation: 'drip',
    language: 'mr',
  },
  {
    farmId: 'farm456',
    name: 'Lasalgaon Onion Plot',
    phone: 'XXXXXX8765',
    lat: 20.145,
    lon: 74.229,
    crop: 'onion',
    stage: 'bulb_initiation',
    irrigation: 'sprinkler',
    language: 'hi',
  },
  {
    farmId: 'farm789',
    name: 'Narayangaon Tomato Terrace',
    phone: 'XXXXXX1122',
    lat: 19.12,
    lon: 73.975,
    crop: 'tomato',
    stage: 'flowering',
    irrigation: 'drip',
    language: 'en',
  },
];

export const DEMO_RISK_BY_FARM = {
  farm123: {
    farmId: 'farm123',
    crop: 'grape',
    stage: 'flowering',
    risk: 'HIGH',
    minTemp: 3,
    from: '2026-12-18T02:00:00+05:30',
    to: '2026-12-18T05:00:00+05:30',
    reasons: [
      'Air temperature is forecast to drop to 3°C between 02:00 AM and 05:00 AM, below the 12°C moderate and 4°C critical bands for flowering grape clusters.',
      'Clear overnight sky and calm winds (under 4 km/h) increase radiative heat loss from vine canopies.',
      'Dew point stays close to air temperature (1.8°C), increasing the chance of frost crystals forming on young flowers.',
      'Low-lying valley terrain allows heavier cold air to pool around the lower rows before sunrise.',
    ],
    advice: [
      'Run drip irrigation for 45–60 minutes around 01:30 AM to release latent soil warmth into the root zone.',
      'Avoid pruning or disturbing soil today; dry, undisturbed soil loses less warmth overnight.',
      'Keep windbreak tarps or orchard borders closed along the north-east slope before sunset.',
      'Prepare safe orchard smoke/mulch heaters near lower valley rows if temperature drops below 2.5°C.',
    ],
    simulated: false,
    valleyPenalty: 1.6,
    bands: { moderate: 12, high: 8, critical: 4 },
    hourly: [
      { time: '18:00', temp: 16.5, dewPoint: 6.0, humidity: 50, windSpeed: 9, risk: 'LOW' },
      { time: '19:00', temp: 14.2, dewPoint: 5.5, humidity: 56, windSpeed: 7, risk: 'LOW' },
      { time: '20:00', temp: 11.8, dewPoint: 5.0, humidity: 63, windSpeed: 6, risk: 'LOW' },
      { time: '21:00', temp: 9.8, dewPoint: 4.5, humidity: 69, windSpeed: 5, risk: 'LOW' },
      { time: '22:00', temp: 8.1, dewPoint: 4.1, humidity: 76, windSpeed: 4, risk: 'LOW' },
      { time: '23:00', temp: 6.9, dewPoint: 3.6, humidity: 80, windSpeed: 3, risk: 'MODERATE' },
      { time: '00:00', temp: 5.6, dewPoint: 3.0, humidity: 84, windSpeed: 3, risk: 'MODERATE' },
      { time: '01:00', temp: 4.5, dewPoint: 2.5, humidity: 87, windSpeed: 2, risk: 'MODERATE' },
      { time: '02:00', temp: 3.6, dewPoint: 2.1, humidity: 90, windSpeed: 2, risk: 'HIGH' },
      { time: '03:00', temp: 3.1, dewPoint: 1.8, humidity: 91, windSpeed: 2, risk: 'HIGH' },
      { time: '04:00', temp: 3.0, dewPoint: 1.8, humidity: 92, windSpeed: 2, risk: 'HIGH' },
      { time: '05:00', temp: 3.4, dewPoint: 2.0, humidity: 90, windSpeed: 3, risk: 'HIGH' },
      { time: '06:00', temp: 4.8, dewPoint: 2.6, humidity: 86, windSpeed: 4, risk: 'MODERATE' },
      { time: '07:00', temp: 7.9, dewPoint: 3.8, humidity: 75, windSpeed: 6, risk: 'LOW' },
      { time: '08:00', temp: 12.1, dewPoint: 4.9, humidity: 61, windSpeed: 8, risk: 'LOW' },
    ],
    // Preview metadata for Unique Features (clearly marked as Demo Preview when not from backend)
    previewMeta: {
      valleyScore: 78,
      valleyLabel: 'High Cold-Air Pooling Pocket',
      valleyNote:
        'Plot sits near a shallow river basin where cold night air settles faster than upper ridges.',
      pastNightHourly: [
        { time: '22:00', temp: 9.4 },
        { time: '23:00', temp: 8.2 },
        { time: '00:00', temp: 7.0 },
        { time: '01:00', temp: 6.1 },
        { time: '02:00', temp: 5.3 },
        { time: '03:00', temp: 4.8 },
        { time: '04:00', temp: 4.6 },
        { time: '05:00', temp: 5.0 },
        { time: '06:00', temp: 6.2 },
      ],
      localizedSummaries: {
        mr: 'द्राक्ष बागेसाठी पहाटे २ ते ५ दरम्यान तापमान ३°C पर्यंत घसरण्याचा उच्च दव/थंडीचा धोका आहे. पहाटे १:३० वाजता ४५ मिनिटे ठिबक सिंचन सुरू ठेवा.',
        hi: 'अंगूर की फसल के लिए रात 2 से सुबह 5 बजे के बीच तापमान 3°C तक गिरने का उच्च पाला जोखिम है। रात 1:30 बजे 45 मिनट के लिए ड्रिप सिंचाई चलाएं।',
        en: 'High frost risk for flowering grapes between 02:00 AM and 05:00 AM (min 3°C). Run drip irrigation briefly at 01:30 AM to keep soil warm.',
      },
    },
  },
  farm456: {
    farmId: 'farm456',
    crop: 'onion',
    stage: 'bulb_initiation',
    risk: 'MODERATE',
    minTemp: 5.8,
    from: '2026-12-18T03:00:00+05:30',
    to: '2026-12-18T05:30:00+05:30',
    reasons: [
      'Minimum air temperature drops to 5.8°C near dawn; onion leaves tolerate light chill better than grapes, but prolonged cold can slow bulb sizing.',
      'Moderate overnight wind (5–6 km/h) mixes air layers and reduces severe ground-frost buildup.',
    ],
    advice: [
      'Keep evening soil moisture steady with a light sprinkler cycle before 09:00 PM.',
      'Inspect low-lying field corners at 06:30 AM for leaf tip yellowing.',
      'Hold off foliar fertilizer spraying until daytime temperatures rise above 15°C.',
    ],
    simulated: false,
    valleyPenalty: 0.6,
    bands: { moderate: 6, high: 4, critical: 2 },
    hourly: [
      { time: '18:00', temp: 18.0, dewPoint: 7.0, humidity: 48, windSpeed: 10, risk: 'LOW' },
      { time: '20:00', temp: 13.5, dewPoint: 6.2, humidity: 61, windSpeed: 8, risk: 'LOW' },
      { time: '22:00', temp: 10.2, dewPoint: 5.5, humidity: 72, windSpeed: 6, risk: 'LOW' },
      { time: '00:00', temp: 8.1, dewPoint: 4.8, humidity: 79, windSpeed: 6, risk: 'LOW' },
      { time: '02:00', temp: 6.5, dewPoint: 4.2, humidity: 85, windSpeed: 5, risk: 'MODERATE' },
      { time: '03:00', temp: 6.0, dewPoint: 4.0, humidity: 87, windSpeed: 5, risk: 'MODERATE' },
      { time: '04:00', temp: 5.8, dewPoint: 3.9, humidity: 88, windSpeed: 5, risk: 'MODERATE' },
      { time: '05:00', temp: 6.1, dewPoint: 4.0, humidity: 86, windSpeed: 5, risk: 'MODERATE' },
      { time: '06:00', temp: 7.4, dewPoint: 4.5, humidity: 82, windSpeed: 6, risk: 'LOW' },
      { time: '08:00', temp: 13.4, dewPoint: 5.8, humidity: 60, windSpeed: 8, risk: 'LOW' },
    ],
    previewMeta: {
      valleyScore: 46,
      valleyLabel: 'Moderate Slope Drainage',
      valleyNote: 'Gentle breeze reduces heavy cold-air stagnation in this open plot.',
      pastNightHourly: [
        { time: '22:00', temp: 11.1 },
        { time: '00:00', temp: 9.0 },
        { time: '02:00', temp: 7.4 },
        { time: '04:00', temp: 6.9 },
        { time: '06:00', temp: 8.2 },
      ],
      localizedSummaries: {
        mr: 'कांदा पिकासाठी पहाटे ३ ते ५:३० दरम्यान तापमान ५.८°C राहील (मध्यम धोका). संध्याकाळी हलके पाणी देऊन जमिनीत ओलावा राखा.',
        hi: 'प्याज़ की फसल के लिए रात 3 से 5:30 बजे के बीच तापमान 5.8°C रहने से मध्यम पाला जोखिम है। शाम को हल्की सिंचाई करके मिट्टी में नमी बनाए रखें।',
        en: 'Moderate chill risk for onion bulb initiation (min 5.8°C between 03:00 and 05:30 AM). Maintain light evening soil moisture.',
      },
    },
  },
  farm789: {
    farmId: 'farm789',
    crop: 'tomato',
    stage: 'flowering',
    risk: 'LOW',
    minTemp: 9.2,
    from: '2026-12-18T04:00:00+05:30',
    to: '2026-12-18T05:30:00+05:30',
    reasons: [
      'Minimum forecast temperature stays at 9.2°C, well above tomato blossom frost injury limits.',
      'Light cloud cover and steady breeze help retain daytime ground heat overnight.',
    ],
    advice: [
      'No emergency frost action needed tonight; follow normal irrigation schedule.',
      'Continue monitoring forecast updates after 06:00 PM tomorrow as winter nights cool further.',
    ],
    simulated: false,
    valleyPenalty: 0.0,
    bands: { moderate: 10, high: 4, critical: 2 },
    hourly: [
      { time: '18:00', temp: 20.4, dewPoint: 8.5, humidity: 46, windSpeed: 11, risk: 'LOW' },
      { time: '20:00', temp: 16.8, dewPoint: 8.0, humidity: 56, windSpeed: 9, risk: 'LOW' },
      { time: '22:00', temp: 13.9, dewPoint: 7.5, humidity: 65, windSpeed: 8, risk: 'LOW' },
      { time: '00:00', temp: 11.6, dewPoint: 7.0, humidity: 73, windSpeed: 7, risk: 'LOW' },
      { time: '02:00', temp: 10.1, dewPoint: 6.6, humidity: 79, windSpeed: 7, risk: 'LOW' },
      { time: '04:00', temp: 9.2, dewPoint: 6.3, humidity: 82, windSpeed: 6, risk: 'LOW' },
      { time: '06:00', temp: 10.5, dewPoint: 6.8, humidity: 78, windSpeed: 7, risk: 'LOW' },
      { time: '08:00', temp: 15.8, dewPoint: 7.9, humidity: 59, windSpeed: 9, risk: 'LOW' },
    ],
    previewMeta: {
      valleyScore: 28,
      valleyLabel: 'Elevated Terrace (Low Pooling)',
      valleyNote: 'Elevated terrace drains cold air downslope naturally.',
      pastNightHourly: [
        { time: '22:00', temp: 14.5 },
        { time: '00:00', temp: 12.2 },
        { time: '02:00', temp: 10.9 },
        { time: '04:00', temp: 10.0 },
        { time: '06:00', temp: 11.2 },
      ],
      localizedSummaries: {
        mr: 'टोमॅटो पिकासाठी आज रात्री थंडीचा धोका कमी आहे (किमान तापमान ९.२°C). नियमित सिंचन वेळापत्रक सुरू ठेवा.',
        hi: 'टमाटर की फसल के लिए आज रात पाले का जोखिम कम है (न्यूनतम तापमान 9.2°C)। सामान्य सिंचाई कार्यक्रम जारी रखें।',
        en: 'Low frost risk tonight for flowering tomato (min 9.2°C). Continue regular schedule.',
      },
    },
  },
};

export function buildSimulatedFrostRisk(farm) {
  const base = DEMO_RISK_BY_FARM[farm?.farmId] || DEMO_RISK_BY_FARM.farm123;
  const crop = farm?.crop || base.crop;
  const stage = farm?.stage || base.stage;

  return {
    farmId: farm?.farmId || base.farmId,
    crop,
    stage,
    risk: 'CRITICAL',
    minTemp: 1.2,
    from: '2026-12-18T01:00:00+05:30',
    to: '2026-12-18T06:00:00+05:30',
    reasons: [
      `SIMULATED EVENT: Sharp radiative cooling pushes canopy temperature down to 1.2°C for ${crop} (${stage.replace('_', ' ')}).`,
      'Calm winds (1–2 km/h) and clear sky trap freezing air near crop height for 5 consecutive hours.',
      'Dew point drops below 0.5°C, creating direct black-frost / ice-crystal injury risk.',
    ],
    advice: [
      'Activate drip or micro-sprinkler frost protection immediately at 00:45 AM and keep running until sunrise.',
      'Deploy protective frost cloth / row covers over sensitive flowering shoots before 10:00 PM.',
      'Coordinate with neighboring growers in the valley pocket for early morning smoke/heat circulation.',
    ],
    simulated: true,
    valleyPenalty: 1.8,
    bands:
      crop === 'tomato'
        ? { moderate: 10, high: 4, critical: 2 }
        : crop === 'onion'
          ? { moderate: 6, high: 4, critical: 2 }
          : { moderate: 12, high: 8, critical: 4 },
    hourly: [
      { time: '18:00', temp: 14.0, dewPoint: 4.0, humidity: 50, windSpeed: 6, risk: 'LOW' },
      { time: '20:00', temp: 10.2, dewPoint: 3.1, humidity: 61, windSpeed: 4, risk: 'LOW' },
      { time: '22:00', temp: 6.4, dewPoint: 2.2, humidity: 74, windSpeed: 3, risk: 'MODERATE' },
      { time: '23:00', temp: 4.8, dewPoint: 1.7, humidity: 80, windSpeed: 2, risk: 'HIGH' },
      { time: '00:00', temp: 3.2, dewPoint: 1.2, humidity: 86, windSpeed: 2, risk: 'HIGH' },
      { time: '01:00', temp: 2.1, dewPoint: 0.7, humidity: 90, windSpeed: 1, risk: 'CRITICAL' },
      { time: '02:00', temp: 1.5, dewPoint: 0.4, humidity: 92, windSpeed: 1, risk: 'CRITICAL' },
      { time: '03:00', temp: 1.2, dewPoint: 0.2, humidity: 93, windSpeed: 1, risk: 'CRITICAL' },
      { time: '04:00', temp: 1.4, dewPoint: 0.3, humidity: 93, windSpeed: 1, risk: 'CRITICAL' },
      { time: '05:00', temp: 1.9, dewPoint: 0.6, humidity: 91, windSpeed: 2, risk: 'CRITICAL' },
      { time: '06:00', temp: 3.1, dewPoint: 1.1, humidity: 86, windSpeed: 3, risk: 'HIGH' },
      { time: '07:00', temp: 6.2, dewPoint: 2.4, humidity: 76, windSpeed: 5, risk: 'MODERATE' },
      { time: '08:00', temp: 10.4, dewPoint: 3.8, humidity: 63, windSpeed: 7, risk: 'LOW' },
    ],
    previewMeta: {
      valleyScore: 89,
      valleyLabel: 'Critical Valley Freeze Simulation',
      valleyNote: 'Simulated freeze condition demonstrating severe cold-air pooling response.',
      pastNightHourly: base.previewMeta?.pastNightHourly || [],
      localizedSummaries: {
        mr: `तात्काळ इशारा (सिम्युलेशन): ${crop} पिकासाठी पहाटे १ ते ६ दरम्यान तापमान १.२°C पर्यंत घसरण्याचा गंभीर धोका आहे. ताबडतोब संरक्षण उपाय सुरू करा.`,
        hi: `आपातकालीन चेतावनी (सिमुलेशन): ${crop} फसल के लिए रात 1 से सुबह 6 बजे के बीच तापमान 1.2°C तक गिरने का गंभीर पाला जोखिम है। तुरंत सुरक्षा उपाय शुरू करें।`,
        en: `SIMULATED CRITICAL FROST: Temperature drops to 1.2°C between 01:00 AM and 06:00 AM for ${crop}. Start protective irrigation and covers immediately.`,
      },
    },
  };
}

export function buildDemoRiskForNewFarm(farm) {
  const base = DEMO_RISK_BY_FARM.farm123;
  const crop = farm.crop || 'grape';
  const stage = farm.stage || 'flowering';
  const isSensitive = stage === 'flowering' || stage === 'fruit_set' || stage === 'seedling';
  const risk = isSensitive ? 'HIGH' : 'MODERATE';
  const minTemp = isSensitive ? 3.4 : 5.4;

  return {
    ...base,
    farmId: farm.farmId,
    crop,
    stage,
    risk,
    minTemp,
    simulated: false,
    reasons: [
      `Clear winter night forecast near (${Number(farm.lat).toFixed(2)}, ${Number(farm.lon).toFixed(2)}) pushes minimum temperature to ${minTemp}°C.`,
      `${crop.charAt(0).toUpperCase() + crop.slice(1)} in ${stage.replace('_', ' ')} stage is ${isSensitive ? 'highly vulnerable' : 'moderately sensitive'} to overnight chilling.`,
      `Irrigation type (${farm.irrigation}) and low overnight wind speed factor into soil heat retention.`,
    ],
    previewMeta: {
      ...base.previewMeta,
      localizedSummaries: {
        mr: `${farm.name} साठी पहाटे २ ते ५ दरम्यान तापमान ${minTemp}°C राहील. पिकाच्या संरक्षणासाठी शिफारस केलेले उपाय पाळा.`,
        hi: `${farm.name} के लिए रात 2 से सुबह 5 बजे के बीच तापमान ${minTemp}°C रहने का अनुमान है। फसल सुरक्षा के लिए दिए गए सुझाव अपनाएं।`,
        en: `Forecast for ${farm.name}: minimum ${minTemp}°C between 02:00 AM and 05:00 AM (${risk} risk). Follow the recommended protection steps.`,
      },
    },
  };
}

export const DEMO_ALERTS_PREVIEW = [
  {
    alertId: 'demo-alert-1',
    farmId: 'farm123',
    channel: 'WhatsApp + Voice (Demo Contract Preview)',
    language: 'mr',
    risk: 'HIGH',
    timestamp: '2026-12-17T18:30:00+05:30',
    status: 'Awaiting M4 Alerts Service',
  },
];
