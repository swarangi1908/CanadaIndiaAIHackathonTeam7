/**
 * Plain-language patient view for Mr. Shah.
 * English is the source text. Hindi, Punjabi and French are MOCK translations, marked
 * isAiTranslation: true. The live app will generate them with Cohere and should have a
 * qualified interpreter confirm them.
 */
import type { LanguageCode, PatientViewContent } from '@/types'

const EN: PatientViewContent = {
  lang: 'en',
  nativeName: 'English',
  englishName: 'English',
  htmlLang: 'en',
  isAiTranslation: false,
  title: 'Your heart check',
  subtitle: 'What your care team knows so far, in plain language.',
  iconArrayCaption: 'Out of 100 people with test results like yours, about {n} were having a heart attack.',
  iconArrayNote: 'This is an estimate from a computer model, not a diagnosis. Your doctors use it together with their own judgement.',
  sections: [
    {
      id: 'found',
      heading: 'What we found',
      items: [
        'You came in with sudden shortness of breath and heavy sweating, but no chest pain.',
        'A blood test called troponin goes up when the heart muscle is strained or damaged. Yours was higher than normal, and it went up between your first and second tests.',
        'Your heart tracing (ECG) shows changes that can happen when the heart is not getting enough blood.',
        'Some people, especially people with diabetes or kidney disease, have a heart attack without chest pain. Your care team is checking carefully for this.',
      ],
    },
    {
      id: 'next',
      heading: 'What happens next',
      items: [
        'Your team will likely repeat the blood test and the heart tracing.',
        'A heart specialist (cardiologist) may come to see you.',
        'They may talk with you about blood-thinning medicines and a test that looks at the arteries of your heart.',
        'Because your kidneys work less well, your team will take extra care with some medicines and with the dye used in some tests.',
      ],
    },
    {
      id: 'questions',
      heading: 'Questions to ask your doctor',
      items: [
        'Am I having a heart attack, and how sure are you?',
        'What tests are next, and when will I get the results?',
        'Should I change any of my usual medicines while I am here?',
        'How will you protect my kidneys during tests?',
        'Who can my family call for updates?',
      ],
    },
  ],
  ui: { readAloud: 'Read aloud', reading: 'Reading…' },
}

const HI: PatientViewContent = {
  lang: 'hi',
  nativeName: 'हिन्दी',
  englishName: 'Hindi',
  htmlLang: 'hi',
  isAiTranslation: true,
  title: 'आपके दिल की जाँच',
  subtitle: 'अब तक आपकी देखभाल टीम को क्या पता है, आसान भाषा में।',
  iconArrayCaption: 'आपके जैसे जाँच परिणाम वाले 100 लोगों में से लगभग {n} को दिल का दौरा पड़ रहा था।',
  iconArrayNote: 'यह एक कंप्यूटर मॉडल का अनुमान है, निदान नहीं। आपके डॉक्टर इसे अपनी समझ के साथ इस्तेमाल करते हैं।',
  sections: [
    {
      id: 'found',
      heading: 'हमें क्या पता चला',
      items: [
        'आप अचानक साँस फूलने और बहुत ज़्यादा पसीना आने की शिकायत के साथ आए, लेकिन सीने में दर्द नहीं था।',
        'ट्रोपोनिन नाम की खून की जाँच तब बढ़ती है जब दिल की मांसपेशी पर ज़ोर पड़ता है या उसे नुकसान होता है। आपका ट्रोपोनिन सामान्य से ज़्यादा था, और पहली और दूसरी जाँच के बीच और बढ़ गया।',
        'आपके दिल की रिकॉर्डिंग (ईसीजी) में ऐसे बदलाव दिखे हैं जो तब हो सकते हैं जब दिल को पर्याप्त खून नहीं मिल रहा हो।',
        'कुछ लोगों को, ख़ासकर डायबिटीज़ या किडनी की बीमारी वाले लोगों को, बिना सीने में दर्द के भी दिल का दौरा पड़ सकता है। आपकी देखभाल टीम इसकी ध्यान से जाँच कर रही है।',
      ],
    },
    {
      id: 'next',
      heading: 'आगे क्या होगा',
      items: [
        'आपकी टीम शायद खून की जाँच और दिल की रिकॉर्डिंग दोबारा करेगी।',
        'दिल के विशेषज्ञ (कार्डियोलॉजिस्ट) आपसे मिलने आ सकते हैं।',
        'वे आपसे खून पतला करने वाली दवाओं और दिल की धमनियों को देखने वाली एक जाँच के बारे में बात कर सकते हैं।',
        'क्योंकि आपकी किडनी कम काम करती है, इसलिए आपकी टीम कुछ दवाओं और कुछ जाँचों में इस्तेमाल होने वाली डाई को लेकर ख़ास सावधानी बरतेगी।',
      ],
    },
    {
      id: 'questions',
      heading: 'अपने डॉक्टर से पूछने के लिए सवाल',
      items: [
        'क्या मुझे दिल का दौरा पड़ रहा है, और आप कितने निश्चित हैं?',
        'आगे कौन-सी जाँचें होंगी, और नतीजे कब मिलेंगे?',
        'क्या यहाँ रहते हुए मुझे अपनी कोई रोज़ की दवा बदलनी चाहिए?',
        'जाँचों के दौरान आप मेरी किडनी को कैसे सुरक्षित रखेंगे?',
        'मेरे परिवार वाले जानकारी के लिए किससे संपर्क करें?',
      ],
    },
  ],
  ui: { readAloud: 'पढ़कर सुनाएँ', reading: 'पढ़ा जा रहा है…' },
}

const PA: PatientViewContent = {
  lang: 'pa',
  nativeName: 'ਪੰਜਾਬੀ',
  englishName: 'Punjabi',
  htmlLang: 'pa',
  isAiTranslation: true,
  title: 'ਤੁਹਾਡੇ ਦਿਲ ਦੀ ਜਾਂਚ',
  subtitle: 'ਹੁਣ ਤੱਕ ਤੁਹਾਡੀ ਦੇਖਭਾਲ ਟੀਮ ਨੂੰ ਕੀ ਪਤਾ ਹੈ, ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ।',
  iconArrayCaption: 'ਤੁਹਾਡੇ ਵਰਗੇ ਟੈਸਟ ਨਤੀਜਿਆਂ ਵਾਲੇ 100 ਲੋਕਾਂ ਵਿੱਚੋਂ ਲਗਭਗ {n} ਨੂੰ ਦਿਲ ਦਾ ਦੌਰਾ ਪੈ ਰਿਹਾ ਸੀ।',
  iconArrayNote: 'ਇਹ ਇੱਕ ਕੰਪਿਊਟਰ ਮਾਡਲ ਦਾ ਅੰਦਾਜ਼ਾ ਹੈ, ਪੱਕਾ ਨਿਦਾਨ ਨਹੀਂ। ਤੁਹਾਡੇ ਡਾਕਟਰ ਇਸਨੂੰ ਆਪਣੀ ਸਮਝ ਦੇ ਨਾਲ ਵਰਤਦੇ ਹਨ।',
  sections: [
    {
      id: 'found',
      heading: 'ਸਾਨੂੰ ਕੀ ਪਤਾ ਲੱਗਾ',
      items: [
        'ਤੁਸੀਂ ਅਚਾਨਕ ਸਾਹ ਚੜ੍ਹਨ ਅਤੇ ਬਹੁਤ ਜ਼ਿਆਦਾ ਪਸੀਨਾ ਆਉਣ ਕਰਕੇ ਆਏ, ਪਰ ਛਾਤੀ ਵਿੱਚ ਦਰਦ ਨਹੀਂ ਸੀ।',
        'ਟ੍ਰੋਪੋਨਿਨ ਨਾਂ ਦਾ ਖੂਨ ਦਾ ਟੈਸਟ ਉਦੋਂ ਵਧਦਾ ਹੈ ਜਦੋਂ ਦਿਲ ਦੀ ਮਾਸਪੇਸ਼ੀ ਉੱਤੇ ਜ਼ੋਰ ਪੈਂਦਾ ਹੈ ਜਾਂ ਨੁਕਸਾਨ ਹੁੰਦਾ ਹੈ। ਤੁਹਾਡਾ ਟ੍ਰੋਪੋਨਿਨ ਆਮ ਨਾਲੋਂ ਵੱਧ ਸੀ, ਅਤੇ ਪਹਿਲੇ ਅਤੇ ਦੂਜੇ ਟੈਸਟ ਦੇ ਵਿਚਕਾਰ ਹੋਰ ਵਧ ਗਿਆ।',
        'ਤੁਹਾਡੇ ਦਿਲ ਦੀ ਰਿਕਾਰਡਿੰਗ (ਈਸੀਜੀ) ਵਿੱਚ ਅਜਿਹੀਆਂ ਤਬਦੀਲੀਆਂ ਦਿਖੀਆਂ ਹਨ ਜੋ ਉਦੋਂ ਹੋ ਸਕਦੀਆਂ ਹਨ ਜਦੋਂ ਦਿਲ ਨੂੰ ਕਾਫ਼ੀ ਖੂਨ ਨਹੀਂ ਮਿਲ ਰਿਹਾ ਹੁੰਦਾ।',
        'ਕੁਝ ਲੋਕਾਂ ਨੂੰ, ਖ਼ਾਸ ਕਰਕੇ ਸ਼ੂਗਰ ਜਾਂ ਗੁਰਦੇ ਦੀ ਬਿਮਾਰੀ ਵਾਲਿਆਂ ਨੂੰ, ਛਾਤੀ ਵਿੱਚ ਦਰਦ ਤੋਂ ਬਿਨਾਂ ਵੀ ਦਿਲ ਦਾ ਦੌਰਾ ਪੈ ਸਕਦਾ ਹੈ। ਤੁਹਾਡੀ ਦੇਖਭਾਲ ਟੀਮ ਇਸਦੀ ਧਿਆਨ ਨਾਲ ਜਾਂਚ ਕਰ ਰਹੀ ਹੈ।',
      ],
    },
    {
      id: 'next',
      heading: 'ਅੱਗੇ ਕੀ ਹੋਵੇਗਾ',
      items: [
        'ਤੁਹਾਡੀ ਟੀਮ ਸ਼ਾਇਦ ਖੂਨ ਦਾ ਟੈਸਟ ਅਤੇ ਦਿਲ ਦੀ ਰਿਕਾਰਡਿੰਗ ਦੁਬਾਰਾ ਕਰੇਗੀ।',
        'ਦਿਲ ਦੇ ਮਾਹਰ (ਕਾਰਡੀਓਲੋਜਿਸਟ) ਤੁਹਾਨੂੰ ਮਿਲਣ ਆ ਸਕਦੇ ਹਨ।',
        'ਉਹ ਤੁਹਾਡੇ ਨਾਲ ਖੂਨ ਪਤਲਾ ਕਰਨ ਵਾਲੀਆਂ ਦਵਾਈਆਂ ਅਤੇ ਦਿਲ ਦੀਆਂ ਨਾੜੀਆਂ ਨੂੰ ਦੇਖਣ ਵਾਲੇ ਇੱਕ ਟੈਸਟ ਬਾਰੇ ਗੱਲ ਕਰ ਸਕਦੇ ਹਨ।',
        'ਕਿਉਂਕਿ ਤੁਹਾਡੇ ਗੁਰਦੇ ਘੱਟ ਕੰਮ ਕਰਦੇ ਹਨ, ਇਸ ਲਈ ਤੁਹਾਡੀ ਟੀਮ ਕੁਝ ਦਵਾਈਆਂ ਅਤੇ ਕੁਝ ਟੈਸਟਾਂ ਵਿੱਚ ਵਰਤੀ ਜਾਣ ਵਾਲੀ ਡਾਈ ਬਾਰੇ ਖ਼ਾਸ ਧਿਆਨ ਰੱਖੇਗੀ।',
      ],
    },
    {
      id: 'questions',
      heading: 'ਆਪਣੇ ਡਾਕਟਰ ਨੂੰ ਪੁੱਛਣ ਲਈ ਸਵਾਲ',
      items: [
        'ਕੀ ਮੈਨੂੰ ਦਿਲ ਦਾ ਦੌਰਾ ਪੈ ਰਿਹਾ ਹੈ, ਅਤੇ ਤੁਸੀਂ ਕਿੰਨੇ ਪੱਕੇ ਹੋ?',
        'ਅੱਗੇ ਕਿਹੜੇ ਟੈਸਟ ਹੋਣਗੇ, ਅਤੇ ਨਤੀਜੇ ਕਦੋਂ ਮਿਲਣਗੇ?',
        'ਕੀ ਇੱਥੇ ਰਹਿੰਦੇ ਹੋਏ ਮੈਨੂੰ ਆਪਣੀ ਕੋਈ ਰੋਜ਼ਾਨਾ ਦਵਾਈ ਬਦਲਣੀ ਚਾਹੀਦੀ ਹੈ?',
        'ਟੈਸਟਾਂ ਦੌਰਾਨ ਤੁਸੀਂ ਮੇਰੇ ਗੁਰਦਿਆਂ ਨੂੰ ਕਿਵੇਂ ਸੁਰੱਖਿਅਤ ਰੱਖੋਗੇ?',
        'ਮੇਰਾ ਪਰਿਵਾਰ ਜਾਣਕਾਰੀ ਲਈ ਕਿਸ ਨਾਲ ਸੰਪਰਕ ਕਰੇ?',
      ],
    },
  ],
  ui: { readAloud: 'ਪੜ੍ਹ ਕੇ ਸੁਣਾਓ', reading: 'ਪੜ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ…' },
}

const FR: PatientViewContent = {
  lang: 'fr',
  nativeName: 'Français',
  englishName: 'French',
  htmlLang: 'fr',
  isAiTranslation: true,
  title: 'Votre bilan cardiaque',
  subtitle: 'Ce que votre équipe soignante sait jusqu’à présent, en termes simples.',
  iconArrayCaption: 'Sur 100 personnes ayant des résultats comme les vôtres, environ {n} faisaient une crise cardiaque.',
  iconArrayNote:
    'Il s’agit d’une estimation par un modèle informatique, pas d’un diagnostic. Vos médecins l’utilisent avec leur propre jugement.',
  sections: [
    {
      id: 'found',
      heading: 'Ce que nous avons trouvé',
      items: [
        'Vous êtes arrivé avec un essoufflement soudain et une forte transpiration, mais sans douleur à la poitrine.',
        'Une prise de sang appelée troponine augmente lorsque le muscle cardiaque est sollicité ou abîmé. La vôtre était plus élevée que la normale et a augmenté entre votre premier et votre deuxième test.',
        'Votre tracé cardiaque (ECG) montre des changements qui peuvent survenir lorsque le cœur ne reçoit pas assez de sang.',
        'Certaines personnes, surtout celles atteintes de diabète ou d’une maladie des reins, font une crise cardiaque sans douleur à la poitrine. Votre équipe soignante vérifie cela attentivement.',
      ],
    },
    {
      id: 'next',
      heading: 'La suite',
      items: [
        'Votre équipe va probablement refaire la prise de sang et le tracé cardiaque.',
        'Un spécialiste du cœur (cardiologue) pourrait venir vous voir.',
        'Il pourrait vous parler de médicaments qui fluidifient le sang et d’un examen qui permet de voir les artères du cœur.',
        'Comme vos reins fonctionnent moins bien, votre équipe fera particulièrement attention à certains médicaments et au produit de contraste utilisé lors de certains examens.',
      ],
    },
    {
      id: 'questions',
      heading: 'Questions à poser à votre médecin',
      items: [
        'Est-ce que je fais une crise cardiaque, et à quel point en êtes-vous sûr ?',
        'Quels sont les prochains examens, et quand aurai-je les résultats ?',
        'Dois-je modifier certains de mes médicaments habituels pendant mon séjour ?',
        'Comment allez-vous protéger mes reins pendant les examens ?',
        'Qui ma famille peut-elle appeler pour avoir des nouvelles ?',
      ],
    },
  ],
  ui: { readAloud: 'Lire à voix haute', reading: 'Lecture…' },
}

export const PATIENT_VIEW_LANGUAGES: { code: LanguageCode; nativeName: string; englishName: string }[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
]

export const MOCK_PATIENT_VIEW: Record<LanguageCode, PatientViewContent> = { en: EN, hi: HI, pa: PA, fr: FR }
